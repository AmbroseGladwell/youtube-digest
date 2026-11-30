import { z } from "zod";
import { TranscriptSegment } from "@overview/domain";

// Whisper's mean log-probability for the segment; absent from a worker deployed before OV-434.
export const HeardSegment = TranscriptSegment.extend({ confidence: z.number().optional() });
export type HeardSegment = z.infer<typeof HeardSegment>;

export const TranscribedAudio = z.object({
  segments: z.array(HeardSegment).min(1),
  audioSeconds: z.number().nonnegative(),
  language: z.string().nullable(),
  gpu: z.string(),
  cold: z.boolean(),
  modelLoadSeconds: z.number().nonnegative(),
  workerSeconds: z.number().nonnegative(),
});
export type TranscribedAudio = z.infer<typeof TranscribedAudio>;

// `waiting` is for a GPU card; `running` is once the worker has started.
export const HostJobState = z.discriminatedUnion("state", [
  z.object({ state: z.literal("waiting") }),
  z.object({ state: z.literal("running") }),
  z.object({ state: z.literal("done"), result: TranscribedAudio }),
  z.object({ state: z.literal("failed"), error: z.string(), detail: z.string().optional() }),
]);
export type HostJobState = z.infer<typeof HostJobState>;

export interface Transcriber {
  submit(audioUrl: string, maxSeconds: number): Promise<string>;
  status(callId: string): Promise<HostJobState>;
  cancel(callId: string): Promise<void>;
}
