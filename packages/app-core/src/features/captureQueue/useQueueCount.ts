import { useKeptLinksController } from "../captures/KeptLinksContext.js";
import { useCaptureQueueController } from "./CaptureQueueContext.js";

export interface QueueCount {
  // Only what will be made: docs/features/followed-feeds.md, "The nav's Queue item" (219h).
  queued: number;
  attention: number;
  forYou: number;
}

// Null while nothing is queued, so every way in hides itself: docs/features/navigation.md, "The queue".
export const useQueueCount = (): QueueCount | null => {
  const queue = useCaptureQueueController();
  const kept = useKeptLinksController();
  const keptWaiting = kept?.links.filter((link) => link.queueStatus === "waiting").length ?? 0;
  const keptFailed = kept?.links.filter((link) => link.queueStatus === "failed").length ?? 0;
  const making = (queue.making === null ? 0 : 1) + (kept?.making == null ? 0 : 1);
  const queued = queue.ready.length + queue.tomorrow.length + keptWaiting + making;
  const attention = queue.attention.length + keptFailed;
  const forYou = queue.forYou.length;
  return !queue.available || queued + attention + forYou === 0 ? null : { queued, attention, forYou };
};
