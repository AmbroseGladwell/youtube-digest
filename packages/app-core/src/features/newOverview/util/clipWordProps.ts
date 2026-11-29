import { captionWords, isClipSource, isWrittenSource, wordSourceOf, type Overview, type WordSource } from "@overview/domain";

export interface ClipWordProps {
  wordSource?: WordSource;
  captionWords?: number;
}

// Counts only, never the caption: docs/features/social-posts.md, "Counting the caption".
export const clipWordProps = (overview: Overview, caption: string | null): ClipWordProps => {
  if (caption === null || !isClipSource(overview.source)) {
    return {};
  }
  const words = captionWords(caption);
  return { wordSource: wordSourceOf(isWrittenSource(overview.source), words), captionWords: words };
};
