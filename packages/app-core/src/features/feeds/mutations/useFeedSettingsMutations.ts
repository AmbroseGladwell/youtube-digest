import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FeedId, FeedOrder, FollowedFeed, PlaylistPace } from "@overview/domain";
import { useStores } from "../../../stores/StoresContext.js";
import { captureQueueKeys } from "../../captureQueue/captureQueueKeys.js";
import { captureKeys } from "../../captures/captureKeys.js";
import { feedKeys } from "../feedKeys.js";

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: feedKeys.all }),
      queryClient.invalidateQueries({ queryKey: captureKeys.all }),
      queryClient.invalidateQueries({ queryKey: captureQueueKeys.all }),
    ]);
};

interface FeedChoice {
  feed: FollowedFeed;
  pace?: PlaylistPace;
  order?: FeedOrder;
}

export const useSetFeedChoiceMutation = () => {
  const { followedFeedStore } = useStores();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ feed, pace, order }: FeedChoice) =>
      followedFeedStore.saveFollowed({ ...feed, ...(pace === undefined ? {} : { pace }), ...(order === undefined ? {} : { order }) }),
    onSuccess: refresh,
  });
};

// Its waiting entries go with it; made overviews stay (docs/features/followed-feeds.md, "Settings › Following").
export const useUnfollowFeedMutation = () => {
  const { followedFeedStore, captureQueueStore } = useStores();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (feedId: FeedId): Promise<{ waitingRemoved: number }> => {
      const waiting = (await captureQueueStore.listQueue()).filter(
        (capture) => capture.status === "waiting" && capture.fromFeed?.id === feedId,
      );
      for (const capture of waiting) {
        await captureQueueStore.removeQueued(capture.videoId);
      }
      await followedFeedStore.unfollow(feedId);
      return { waitingRemoved: waiting.length };
    },
    onSuccess: refresh,
  });
};
