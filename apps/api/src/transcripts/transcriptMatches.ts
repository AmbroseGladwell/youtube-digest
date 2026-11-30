import {
  Capture,
  CAPTURE_MIGRATIONS,
  isEmptyTranscriptQuery,
  Overview,
  OVERVIEW_MIGRATIONS,
  readStoredRecord,
  isArticleText,
  KeptSourceText,
  sourceKey,
  stampSchemaVersion,
  textSnippet,
  transcriptBlocks,
  transcriptQueryOf,
  transcriptSnippet,
  type StoredArticleText,
  type StoredTranscript,
  type TranscriptMoment,
  type TranscriptQuery,
  type VideoId,
} from "@overview/domain";
import type { AccountId } from "../auth/AccountId.js";
import type { RecordsRepository } from "../records/RecordsRepository.js";
import type { PassageMatch, TranscriptPassagesRepository } from "./TranscriptPassagesRepository.js";
import type { TranscriptsRepository } from "./TranscriptsRepository.js";

export const TRANSCRIPT_RESULTS = 30;
export const MOMENTS_PER_SOURCE = 3;

export type ParagraphMoment = Omit<TranscriptMoment, "startMs"> & { paragraph: number };
export type SourceMoment = TranscriptMoment | ParagraphMoment;

export const isParagraphMoment = (moment: SourceMoment): moment is ParagraphMoment => "paragraph" in moment;

export interface TranscriptMatch {
  overview: Overview;
  mentions: number;
  moments: SourceMoment[];
}

export interface TranscriptMatchesOptions {
  limit?: number;
  withinSources?: readonly string[] | null;
  withArticles?: boolean;
}

export interface TranscriptMatchesDeps {
  passages: TranscriptPassagesRepository;
  records: RecordsRepository;
  transcripts: TranscriptsRepository;
}

const liveOverviewsBySource = async (records: RecordsRepository, accountId: AccountId, keys: string[]): Promise<Map<string, Overview>> => {
  const bySource = new Map<string, Overview>();
  for (const record of await records.liveOverviewsOfSources(accountId, keys)) {
    const read = readStoredRecord(stampSchemaVersion(record.body ?? {}, record.schemaVersion), Overview, OVERVIEW_MIGRATIONS);
    const key = read.status === "read" ? sourceKey(read.record.source) : null;
    if (read.status === "read" && key !== null && !bySource.has(key)) {
      bySource.set(key, read.record);
    }
  }
  return bySource;
};

interface SourceMatch<T> {
  item: T;
  mentions: number;
  moments: SourceMoment[];
}

const timedMoments = (transcript: StoredTranscript, hits: PassageMatch[], query: TranscriptQuery): TranscriptMoment[] => {
  const blocks = transcriptBlocks(transcript.segments);
  return hits
    .flatMap((hit) => ("startMs" in hit ? (transcriptSnippet(blocks, hit, query) ?? []) : []))
    .filter((moment, index, all) => all.findIndex((other) => other.startMs === moment.startMs) === index);
};

const paragraphMoments = (article: StoredArticleText, hits: PassageMatch[], query: TranscriptQuery): ParagraphMoment[] => {
  const paragraphs = article.sections.flatMap((section) => section.paragraphs);
  return hits.flatMap((hit) => {
    const found = "paragraph" in hit ? paragraphs.find((paragraph) => paragraph.number === hit.paragraph) : undefined;
    return found === undefined ? [] : [{ paragraph: found.number, ...textSnippet(found.text, query) }];
  });
};

type LiveOf<T> = (records: RecordsRepository, accountId: AccountId, keys: string[]) => Promise<Map<string, T>>;

const sourceMatches = async <T>(
  { passages, records, transcripts }: TranscriptMatchesDeps,
  accountId: AccountId,
  text: string,
  liveOf: LiveOf<T>,
  { limit = TRANSCRIPT_RESULTS, withinSources = null, withArticles = false }: TranscriptMatchesOptions,
): Promise<SourceMatch<T>[]> => {
  const query = transcriptQueryOf(text);
  if (isEmptyTranscriptQuery(query)) {
    return [];
  }
  await passages.backfill(accountId);
  const hits = await passages.matching(accountId, query, MOMENTS_PER_SOURCE, withinSources, withArticles);
  const sources = [...new Set(hits.map((hit) => hit.videoId))];
  const live = await liveOf(records, accountId, sources);
  const matches: SourceMatch<T>[] = [];
  for (const source of sources.filter((key) => live.has(key)).slice(0, limit)) {
    const stored = KeptSourceText.safeParse(await transcripts.get(accountId, source as VideoId));
    if (!stored.success) {
      continue;
    }
    const ofSource = hits.filter((hit) => hit.videoId === source);
    const moments = isArticleText(stored.data)
      ? paragraphMoments(stored.data, ofSource, query)
      : timedMoments(stored.data, ofSource, query);
    if (moments.length > 0) {
      matches.push({ item: live.get(source)!, mentions: ofSource[0]!.mentions, moments });
    }
  }
  return matches;
};

// One account's transcripts only, most mentions first: docs/features/transcript-search.md.
export const transcriptMatches = async (
  deps: TranscriptMatchesDeps,
  accountId: AccountId,
  text: string,
  options: TranscriptMatchesOptions = {},
): Promise<TranscriptMatch[]> =>
  (await sourceMatches(deps, accountId, text, liveOverviewsBySource, options)).map(({ item, mentions, moments }) => ({
    overview: item,
    mentions,
    moments,
  }));

const liveItemsBySource = async (records: RecordsRepository, accountId: AccountId, keys: string[]): Promise<Map<string, string>> => {
  const bySource = new Map(
    [...(await liveOverviewsBySource(records, accountId, keys))].map(([key, overview]) => [key, overview.id as string]),
  );
  for (const record of await records.liveOfSources(accountId, "capture", keys)) {
    const read = readStoredRecord(stampSchemaVersion(record.body ?? {}, record.schemaVersion), Capture, CAPTURE_MIGRATIONS);
    if (read.status === "read" && read.record.stage === "saved" && !bySource.has(read.record.sourceKey)) {
      bySource.set(read.record.sourceKey, read.record.id);
    }
  }
  return bySource;
};

export interface ItemTranscriptMatch {
  id: string;
  mentions: number;
  moments: TranscriptMoment[];
}

// The app's own search also finds items saved without an overview; the MCP connector never does (docs/features/kept-links.md).
export const itemTranscriptMatches = async (
  deps: TranscriptMatchesDeps,
  accountId: AccountId,
  text: string,
): Promise<ItemTranscriptMatch[]> =>
  (await sourceMatches(deps, accountId, text, liveItemsBySource, {})).map(({ item, mentions, moments }) => ({
    id: item,
    mentions,
    moments: moments.filter((moment): moment is TranscriptMoment => !isParagraphMoment(moment)),
  }));
