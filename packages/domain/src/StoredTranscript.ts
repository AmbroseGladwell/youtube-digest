import { z } from "zod";
import { VideoId } from "./Brands.js";
import { TranscriptSegment } from "./TranscriptSegment.js";
import { VideoSource } from "./VideoSource.js";

export const StoredTranscript = z.object({
  videoId: VideoId,
  segments: z.array(TranscriptSegment),
  // The reader is told which, rather than shown machine-heard text as the video's words.
  generated: z.boolean(),
  fetchedAt: z.iso.datetime(),
  // Optional: a missing block is a one-call cache miss, not a migration (docs/features/watching-detection.md).
  video: VideoSource.optional(),
  // Heard as music rather than talk, so never counted or written from: docs/features/social-posts.md, "Lyrics".
  musicSegments: z.array(z.int().nonnegative()).optional(),
});
export type StoredTranscript = z.infer<typeof StoredTranscript>;
