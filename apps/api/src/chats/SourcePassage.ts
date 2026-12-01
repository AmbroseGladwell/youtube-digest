import { formatClock, StoredArticleText, StoredTranscript, type ChatCitation, type OtherOverviewCitation } from "@overview/domain";
import { articlePassages, type ParagraphPassage } from "./articlePassages.js";
import { transcriptPassages, type Passage } from "./transcriptPassages.js";

// A minute of a transcript, or a paragraph of a page's kept text (OV-432).
export type SourcePassage = Passage | ParagraphPassage;

export const placeOf = (passage: SourcePassage): number => ("paragraph" in passage ? passage.paragraph : passage.startMs);

export const byPlace = (left: SourcePassage, right: SourcePassage): number => placeOf(left) - placeOf(right);

export const sourceCitation = (passage: SourcePassage): ChatCitation =>
  "paragraph" in passage ? { paragraph: passage.paragraph } : { startMs: passage.startMs, endMs: passage.endMs };

export const otherSourcePlace = (passage: SourcePassage): Pick<OtherOverviewCitation, "range" | "paragraph"> =>
  "paragraph" in passage ? { paragraph: passage.paragraph } : { range: { startMs: passage.startMs, endMs: passage.endMs } };

export const labelledPassageLine = (label: string, passage: SourcePassage): string =>
  "paragraph" in passage
    ? `[${label}.${passage.id}] ${passage.text}`
    : `[${label}.${passage.id} ${formatClock(passage.startMs / 1000)}] ${passage.text}`;

export const sourcePassagesOf = (body: unknown): SourcePassage[] | null => {
  const transcript = StoredTranscript.safeParse(body);
  if (transcript.success) {
    return transcriptPassages(transcript.data.segments);
  }
  const article = StoredArticleText.safeParse(body);
  return article.success ? articlePassages(article.data) : null;
};
