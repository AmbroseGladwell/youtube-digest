import { spokenSegments, type StoredTranscript } from "@overview/domain";
import { countWords } from "../../../util/countWords.js";

export interface MusicHeardProps {
  segments: number;
  musicSegments: number;
  words: number;
  musicWords: number;
}

const wordsIn = (segments: readonly { text: string }[]): number => segments.reduce((total, segment) => total + countWords(segment.text), 0);

// Counts only, never the words: docs/features/social-posts.md, "Lyrics".
export const musicHeardProps = (transcript: StoredTranscript): MusicHeardProps => {
  const words = wordsIn(transcript.segments);
  return {
    segments: transcript.segments.length,
    musicSegments: transcript.musicSegments?.length ?? 0,
    words,
    musicWords: words - wordsIn(spokenSegments(transcript)),
  };
};
