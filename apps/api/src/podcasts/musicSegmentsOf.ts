import { wordCount } from "@overview/domain";
import type { HeardSegment } from "./Transcriber.js";

// Measured on real reels (docs/features/social-posts.md, "Lyrics"): talk ran about -0.03 and 3 words a second.
export const MUSIC_CONFIDENCE_BELOW = -0.35;
export const MUSIC_WORDS_A_SECOND_BELOW = 1;

const wordsASecond = (segment: HeardSegment): number => {
  const seconds = (segment.endMs - segment.startMs) / 1000;
  return seconds <= 0 ? Number.POSITIVE_INFINITY : wordCount(segment.text) / seconds;
};

export const musicSegmentsOf = (segments: readonly HeardSegment[]): number[] =>
  segments.flatMap((segment, index) =>
    segment.confidence !== undefined && segment.confidence < MUSIC_CONFIDENCE_BELOW && wordsASecond(segment) < MUSIC_WORDS_A_SECOND_BELOW
      ? [index]
      : [],
  );
