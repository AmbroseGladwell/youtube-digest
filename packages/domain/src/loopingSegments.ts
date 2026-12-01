import type { TranscriptSegment } from "./TranscriptSegment.js";

// A caption track or Whisper stuck on one phrase: docs/features/social-posts.md, "Looping words".
export const LOOP_FEWEST_WORDS = 12;
export const LOOP_DISTINCT_THREE_WORDS_BELOW = 0.4;

const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}']/gu, ""))
    .filter(Boolean);

export const loops = (text: string): boolean => {
  const words = wordsOf(text);
  if (words.length < LOOP_FEWEST_WORDS) {
    return false;
  }
  const threes = words.slice(2).map((word, index) => `${words[index]} ${words[index + 1]} ${word}`);
  return new Set(threes).size / threes.length < LOOP_DISTINCT_THREE_WORDS_BELOW;
};

export interface WithoutLoops<Segment> {
  kept: Segment[];
  looping: number;
}

export const withoutLoops = <Segment extends TranscriptSegment>(segments: readonly Segment[]): WithoutLoops<Segment> => {
  const kept = segments.filter((segment) => !loops(segment.text));
  return { kept, looping: segments.length - kept.length };
};
