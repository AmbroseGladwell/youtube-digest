import type { StoredTranscript } from "./StoredTranscript.js";
import type { TranscriptSegment } from "./TranscriptSegment.js";

// What was said, without what was heard as music: docs/features/social-posts.md, "Lyrics".
export const spokenSegments = (transcript: Pick<StoredTranscript, "segments" | "musicSegments">): TranscriptSegment[] => {
  const music = new Set(transcript.musicSegments ?? []);
  return music.size === 0 ? transcript.segments : transcript.segments.filter((_, index) => !music.has(index));
};
