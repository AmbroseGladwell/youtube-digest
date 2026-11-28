import { useMutation, useQueryClient } from "@tanstack/react-query";
import { feedIdOf, OverviewId, type FeedOrder, type FeedSnapshot, type FollowedFeed, type PlaylistPace } from "@overview/domain";
import { useStores } from "../../../stores/StoresContext.js";
import { captureQueueKeys } from "../../captureQueue/captureQueueKeys.js";
import { captureKeys } from "../../captures/captureKeys.js";
import { feedKeys } from "../feedKeys.js";
import type { KeyedFeedEntry } from "../types/KeyedFeedEntry.js";
import { feedEntryCapture } from "../util/feedEntryCapture.js";

export interface FollowFeed {
  snapshot: FeedSnapshot;
  backfill: readonly KeyedFeedEntry[];
  pace: PlaylistPace;
  order: FeedOrder;
}

// Following marks every entry seen, then queues the backfill asked for: docs/features/followed-feeds.md, "Following from a link".
export const useFollowFeedMutation = () => {
  const { followedFeedStore, captureStore } = useStores();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ snapshot, backfill, pace, order }: FollowFeed): Promise<{ queued: number }> => {
      const id = await feedIdOf(snapshot.feedUrl);
      const now = new Date();
      const already = (await followedFeedStore.listFollowed()).find((feed) => feed.id === id);
      const feed: FollowedFeed = already ?? {
        id,
        feedUrl: snapshot.feedUrl,
        kind: snapshot.kind,
        title: snapshot.title,
        siteUrl: snapshot.siteUrl,
        imageUrl: snapshot.imageUrl,
        followedAt: now.toISOString(),
        pace,
        order,
        unavailable: null,
      };
      if (already === undefined) {
        await followedFeedStore.saveFollowed(feed);
      }
      await followedFeedStore.saveCheck({
        feedId: id,
        seenEntryIds: snapshot.entries.map((entry) => entry.id),
        checkedAt: now.toISOString(),
      });
      for (const [index, entry] of backfill.entries()) {
        await captureStore.saveCapture(
          feedEntryCapture(entry, feed, OverviewId.parse(globalThis.crypto.randomUUID()), new Date(now.getTime() + index)),
        );
      }
      return { queued: backfill.length };
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: feedKeys.followed() }),
        queryClient.invalidateQueries({ queryKey: captureKeys.all }),
        queryClient.invalidateQueries({ queryKey: captureQueueKeys.all }),
      ]);
    },
  });
};
