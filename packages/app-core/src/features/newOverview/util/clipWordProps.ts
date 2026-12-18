import {
  captionWords,
  isClipSource,
  isWrittenNote,
  isWrittenSource,
  wordSourceOf,
  type ClipSource,
  type Overview,
  type WordSource,
} from "@overview/domain";

export interface ClipWordProps {
  wordSource?: WordSource;
  captionWords?: number;
  clipPlatform?: ClipSource["kind"];
}

const noteWordsOf = (overview: Overview) => {
  if (isWrittenSource(overview.source)) {
    return "post" as const;
  }
  return isWrittenNote(overview) ? ("caption" as const) : ("spoken" as const);
};

// Counts only, never the caption: docs/features/social-posts.md, "Counting the caption".
export const clipWordProps = (overview: Overview, caption: string | null): ClipWordProps => {
  if (caption === null || !isClipSource(overview.source)) {
    return {};
  }
  const words = captionWords(caption);
  return { wordSource: wordSourceOf(noteWordsOf(overview), words), captionWords: words, clipPlatform: overview.source.kind };
};
