import { isArticleText, KeptSourceText, type StoredArticleText, type TranscriptQuery } from "@overview/domain";
import type { AccountId } from "../auth/AccountId.js";
import type { SqlClient } from "../db/SqlClient.js";
import { sourcePassagesOf, type SourcePassage } from "../chats/SourcePassage.js";
import { transcriptPassages } from "../chats/transcriptPassages.js";

const STOPWORDS = new Set(
  "a an and are as at be been but by can could did do does doing for from had has have he her his how i if in into is it its just me my of on or our out she so than that the their them then there these they this to up was we were what when where which who why will with would you your about after all also any because before being both each few more most much no not now only other over own same should some such too under until very via whom yours say says said tell told saved video videos overview overviews episode".split(
    " ",
  ),
);
const MOST_TERMS = 12;

export const keywordTermsOf = (question: string): string[] => {
  const words = question
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word));
  return [...new Set(words)].slice(0, MOST_TERMS);
};

export interface KeywordHit {
  videoId: string;
  passage: SourcePassage;
  // OV-352 measured it: 54 of 68 answers cited the right moment with the minute either side, 45 without.
  around: SourcePassage[];
  score: number;
}

export type PassagePlace = { startMs: number; endMs: number } | { paragraph: number };

export type PassageMatch = PassagePlace & {
  videoId: string;
  mentions: number;
};

export interface SearchOptions {
  limit: number;
  except?: readonly string[];
  within?: readonly string[] | null;
}

// Rarity weights: docs/features/transcript-storage.md, "A search index of the minutes (OV-352)".
export class TranscriptPassagesRepository {
  #sql: SqlClient;

  constructor(sql: SqlClient) {
    this.#sql = sql;
  }

  // Run inside the transcript's own write, so the index never lags it.
  static async index(tx: SqlClient, accountId: AccountId, videoId: string, kept: KeptSourceText): Promise<void> {
    await tx.query("delete from transcript_passages where account_id = $1 and video_id = $2", [accountId, videoId]);
    if (isArticleText(kept)) {
      await TranscriptPassagesRepository.#indexParagraphs(tx, accountId, videoId, kept);
      return;
    }
    const passages = transcriptPassages(kept.segments).filter((passage) => passage.text.length > 0);
    if (passages.length === 0) {
      return;
    }
    await tx.query(
      `insert into transcript_passages (account_id, video_id, passage_id, start_ms, end_ms, terms)
       select $1, $2, p.id, p.start_ms, p.end_ms, to_tsvector('english', p.body)
         from unnest($3::text[], $4::int[], $5::int[], $6::text[]) as p(id, start_ms, end_ms, body)`,
      [
        accountId,
        videoId,
        passages.map((passage) => passage.id),
        passages.map((passage) => passage.startMs),
        passages.map((passage) => passage.endMs),
        passages.map((passage) => passage.text),
      ],
    );
  }

  static async #indexParagraphs(tx: SqlClient, accountId: AccountId, videoId: string, article: StoredArticleText): Promise<void> {
    const paragraphs = article.sections.flatMap((section) => section.paragraphs);
    await tx.query(
      `insert into transcript_passages (account_id, video_id, passage_id, paragraph, terms)
       select $1, $2, 'a' || p.number, p.number, to_tsvector('english', p.body)
         from unnest($3::int[], $4::text[]) as p(number, body)`,
      [accountId, videoId, paragraphs.map((paragraph) => paragraph.number), paragraphs.map((paragraph) => paragraph.text)],
    );
  }

  async backfill(accountId: AccountId): Promise<number> {
    const rows = await this.#sql.query<{ video_id: string; body: unknown }>(
      `select t.video_id, t.body from account_transcripts t
        where t.account_id = $1
          and not exists (select 1 from transcript_passages p where p.account_id = t.account_id and p.video_id = t.video_id)`,
      [accountId],
    );
    let indexed = 0;
    for (const row of rows) {
      const parsed = KeptSourceText.safeParse(row.body);
      if (!parsed.success) {
        continue;
      }
      await this.#sql.transaction((tx) => TranscriptPassagesRepository.index(tx, accountId, row.video_id, parsed.data));
      indexed += 1;
    }
    return indexed;
  }

  // Only live overviews' transcripts count, so a passage never outlives the note it came with.
  async search(accountId: AccountId, question: string, { limit, except = [], within = null }: SearchOptions): Promise<KeywordHit[]> {
    const terms = keywordTermsOf(question);
    if (terms.length === 0 || limit <= 0) {
      return [];
    }
    const rows = await this.#sql.query<{ video_id: string; passage_id: string; paragraph: number | null; score: number }>(
      `with q as (
         select term, plainto_tsquery('english', term) as query from unnest($2::text[]) as term
       ),
       scoped as (
         select p.* from transcript_passages p
          where p.account_id = $1
            and not (p.video_id = any($3::text[]))
            and ($4::text[] is null or p.video_id = any($4::text[]))
       ),
       weighted as (
         select q.query,
                ln(1 + ((select count(*) from scoped) - count(s.*) + 0.5) / (count(s.*) + 0.5)) as idf
           from q left join scoped s on s.terms @@ q.query
          where q.query::text <> ''
          group by q.query
       )
       select s.video_id, s.passage_id, s.paragraph, s.start_ms, sum(w.idf * ts_rank(s.terms, w.query, 1)) as score
         from scoped s join weighted w on s.terms @@ w.query
        group by s.video_id, s.passage_id, s.paragraph, s.start_ms
        order by score desc, s.video_id, s.start_ms, s.paragraph
        limit $5`,
      [accountId, terms, [...except], within === null ? null : [...within], limit],
    );
    const cut = await this.#passagesOf(accountId, [...new Set(rows.map((row) => row.video_id))]);
    return rows.flatMap((row) => {
      const all = cut.get(row.video_id) ?? [];
      const at = all.findIndex((passage) =>
        row.paragraph === null ? passage.id === row.passage_id : "paragraph" in passage && passage.paragraph === row.paragraph,
      );
      if (at === -1) {
        return [];
      }
      return [{ videoId: row.video_id, passage: all[at]!, around: all.slice(Math.max(0, at - 1), at + 2), score: Number(row.score) }];
    });
  }

  // Every word, or the whole phrase, within one minute: docs/features/transcript-search.md, "What matches".
  async matching(
    accountId: AccountId,
    { phrases, words }: TranscriptQuery,
    momentsPerSource: number,
    within: readonly string[] | null = null,
    withArticles = false,
  ): Promise<PassageMatch[]> {
    const parts = [
      ...(words.length === 0 ? [] : [{ build: "plainto_tsquery", text: words.join(" ") }]),
      ...phrases.map((phrase) => ({ build: "phraseto_tsquery", text: phrase })),
    ];
    if (parts.length === 0) {
      return [];
    }
    const query = parts.map((part, index) => `${part.build}('english', $${index + 5})`).join(" && ");
    const rows = await this.#sql.query<{
      video_id: string;
      start_ms: number | null;
      end_ms: number | null;
      paragraph: number | null;
      mentions: string | number;
    }>(
      `with q as (select ${query} as query),
       hits as (
         select p.video_id, p.start_ms, p.end_ms, p.paragraph, ts_rank(p.terms, q.query) as rank
           from transcript_passages p, q
          where p.account_id = $1
            and ($3::text[] is null or p.video_id = any($3::text[]))
            and ($4 or p.paragraph is null)
            and numnode(q.query) > 0 and p.terms @@ q.query
       ),
       ranked as (
         select hits.*,
                row_number() over (partition by video_id order by rank desc, start_ms, paragraph) as place,
                count(*) over (partition by video_id) as mentions,
                max(rank) over (partition by video_id) as best
           from hits
       )
       select video_id, start_ms, end_ms, paragraph, mentions from ranked
        where place <= $2
        order by mentions desc, best desc, video_id, place`,
      [accountId, momentsPerSource, within === null ? null : [...within], withArticles, ...parts.map((part) => part.text)],
    );
    return rows.map(({ video_id, start_ms, end_ms, paragraph, mentions }) => ({
      videoId: video_id,
      mentions: Number(mentions),
      ...(paragraph === null ? { startMs: start_ms!, endMs: end_ms! } : { paragraph }),
    }));
  }

  async #passagesOf(accountId: AccountId, videoIds: readonly string[]): Promise<Map<string, SourcePassage[]>> {
    if (videoIds.length === 0) {
      return new Map();
    }
    const rows = await this.#sql.query<{ video_id: string; body: unknown }>(
      "select video_id, body from account_transcripts where account_id = $1 and video_id = any($2::text[])",
      [accountId, [...videoIds]],
    );
    return new Map(
      rows.flatMap((row) => {
        const passages = sourcePassagesOf(row.body);
        return passages === null ? [] : [[row.video_id, passages] as const];
      }),
    );
  }
}
