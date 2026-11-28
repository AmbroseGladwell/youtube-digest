import type { FeedEntry } from "@overview/domain";
import { ENTRY_KIND_LABEL } from "./feedKindCopy.js";

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export const entryLength = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours === 0) {
    return `${Math.max(minutes, 1)} min`;
  }
  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
};

// "Episode · 24 Nov · 58 min": its kind, then what the feed gives (219a).
export const feedEntryLine = (entry: Pick<FeedEntry, "kind" | "publishedAt" | "durationSeconds">): string =>
  [
    ENTRY_KIND_LABEL[entry.kind],
    entry.publishedAt === null ? null : SHORT_DATE.format(new Date(entry.publishedAt)),
    entry.durationSeconds === null ? null : entryLength(entry.durationSeconds),
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
