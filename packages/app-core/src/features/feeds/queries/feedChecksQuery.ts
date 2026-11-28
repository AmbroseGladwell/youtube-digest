import { queryOptions, useQuery } from "@tanstack/react-query";
import type { FollowedFeedCheck, FollowedFeedStore } from "@overview/domain";
import { useStores } from "../../../stores/StoresContext.js";
import { feedKeys } from "../feedKeys.js";

// This device's own checks of each followed feed.
export const feedChecksQueryOptions = (store: FollowedFeedStore) =>
  queryOptions({
    queryKey: feedKeys.checks(),
    queryFn: async (): Promise<Map<string, FollowedFeedCheck>> => {
      const feeds = await store.listFollowed();
      const checks = await Promise.all(feeds.map((feed) => store.getCheck(feed.id)));
      return new Map(checks.flatMap((check) => (check === null ? [] : [[check.feedId, check] as const])));
    },
  });

export const useFeedChecksQuery = () => {
  const { followedFeedStore } = useStores();
  return useQuery(feedChecksQueryOptions(followedFeedStore));
};
