import type { FeedEntry, FeedSnapshot } from "@overview/domain";
import type { KeyedFeedEntry } from "../types/KeyedFeedEntry.js";

export const BACKFILL = 10;
const LATEST_SHOWN = 3;
// The stored copy keeps a feed's newest 50 (followed-feeds.md, "The stored copy"), so a full one says "latest".
const STORED_ENTRIES = 50;

export interface FeedPreview {
  inFeed: number;
  onlyTheLatest: boolean;
  held: number;
  latest: FeedEntry[];
  backfill: KeyedFeedEntry[];
}

const newestFirst = <T>(items: readonly T[], dateOf: (item: T) => string | null): T[] =>
  [...items].sort((left, right) => (dateOf(right) ?? "").localeCompare(dateOf(left) ?? ""));

// Counted in code, never by a model (docs/prototype/constraints.md).
export const feedPreview = (snapshot: FeedSnapshot, keyed: readonly KeyedFeedEntry[], known: ReadonlySet<string>): FeedPreview => {
  const fresh = keyed.filter(({ sourceKey }) => !known.has(sourceKey));
  return {
    inFeed: snapshot.entries.length,
    onlyTheLatest: snapshot.kind === "youTubeChannel" || snapshot.entries.length >= STORED_ENTRIES,
    held: keyed.length - fresh.length,
    latest: newestFirst(snapshot.entries, (entry) => entry.publishedAt).slice(0, LATEST_SHOWN),
    backfill: newestFirst(fresh, ({ entry }) => entry.publishedAt).slice(0, BACKFILL),
  };
};
