import { queueOriginOf, type FollowedFeed, type FollowedFeedCheck, type PlaylistPace, type QueuedCapture } from "@overview/domain";
import type { StrokeIconName } from "../../../components/shared/StrokeIcon/StrokeIcon.js";
import { FEED_KIND_ICON, FEED_KIND_LABEL } from "../../feeds/util/feedKindCopy.js";

export interface WaitingSource {
  id: string;
  title: string;
  kind: string;
  icon: StrokeIconName;
  imageUrl: string | null;
  round: boolean;
  pace: PlaylistPace;
  gone: boolean;
  captures: QueuedCapture[];
  fresh: QueuedCapture[];
  earlier: QueuedCapture[];
  dropped: number;
}

export interface WaitingSourcesContext {
  feeds: ReadonlyMap<string, FollowedFeed>;
  checks: ReadonlyMap<string, FollowedFeedCheck>;
  lastLooked: Readonly<Record<string, string>>;
  paceOf: (originId: string) => PlaylistPace;
}

// One heading per playlist or feed, its entries in the queue's order: docs/features/followed-feeds.md, "Waiting for you".
export const waitingSources = (forYou: readonly QueuedCapture[], context: WaitingSourcesContext): WaitingSource[] => {
  const sources = new Map<string, WaitingSource>();
  for (const capture of forYou) {
    const origin = queueOriginOf(capture);
    const looked = context.lastLooked[origin.id];
    const isNew = looked !== undefined && capture.queuedAt > looked;
    let source = sources.get(origin.id);
    if (source === undefined) {
      const feed = capture.fromFeed == null ? undefined : context.feeds.get(capture.fromFeed.id);
      const kind = capture.fromFeed?.kind ?? null;
      source = {
        id: origin.id,
        title: feed?.title ?? origin.title,
        kind: kind === null ? "YouTube playlist" : FEED_KIND_LABEL[kind],
        icon: kind === null ? "listPlay" : FEED_KIND_ICON[kind],
        imageUrl: feed?.imageUrl ?? null,
        round: kind === "youTubeChannel",
        pace: context.paceOf(origin.id),
        gone: feed?.unavailable === "gone",
        captures: [],
        fresh: [],
        earlier: [],
        dropped: context.checks.get(origin.id)?.dropped ?? 0,
      };
      sources.set(origin.id, source);
    }
    source.captures.push(capture);
    (isNew ? source.fresh : source.earlier).push(capture);
  }
  return [...sources.values()];
};

export const minutesAgo = (from: string, now: Date): string => {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(from).getTime()) / 60_000));
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  }
  const hours = Math.round(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
};

// Never promises freshness: when feeds were checked, or that our stored copy answered (219e).
export const feedsCheckedLine = (checks: readonly FollowedFeedCheck[], now: Date): string | null => {
  if (checks.length === 0) {
    return null;
  }
  const fromCopy = checks.filter((check) => check.fromOurCopy === true && check.readAt !== undefined);
  if (fromCopy.length > 0) {
    const oldest = fromCopy.map((check) => check.readAt!).sort()[0]!;
    return `Feeds last read ${minutesAgo(oldest, now)}, from our copy. Newer ones may be waiting.`;
  }
  const latest = checks
    .map((check) => check.checkedAt)
    .sort()
    .at(-1)!;
  return `Feeds checked when you opened the app, ${minutesAgo(latest, now)}.`;
};
