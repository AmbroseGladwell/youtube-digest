import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useStores } from "../../stores/StoresContext.js";
import { captureKeys } from "../captures/captureKeys.js";
import { useAnalytics } from "../analytics/AnalyticsContext.js";
import { usePlan } from "../plus/usePlan.js";
import { useErrorReporter } from "../errors/ErrorReporterContext.js";
import { checkFollowedFeeds } from "./api/checkFollowedFeeds.js";
import { feedKeys } from "./feedKeys.js";
import { useFollowedFeedsQuery } from "./queries/followedFeedsQuery.js";
import { useFeedApi } from "./useFeedApi.js";

// Each feed once per opening, signed in only: docs/features/followed-feeds.md, "Checking on opening".
export const useFeedCheck = (): void => {
  const { followedFeedStore, captureStore, overviewStore } = useStores();
  const queryClient = useQueryClient();
  const reporter = useErrorReporter();
  const analytics = useAnalytics();
  const { plan } = usePlan();
  const access = useFeedApi();
  const followed = useFollowedFeedsQuery();
  const checked = useRef<{ library: string; feeds: Set<string> }>({ library: "", feeds: new Set() });
  const api = access?.api ?? null;
  const library = access?.library ?? "";

  useEffect(() => {
    if (api === null || !followed.isSuccess) {
      return;
    }
    if (checked.current.library !== library) {
      checked.current = { library, feeds: new Set() };
    }
    const feeds = followed.data.filter((feed) => !checked.current.feeds.has(feed.id));
    if (feeds.length === 0) {
      return;
    }
    for (const feed of feeds) {
      checked.current.feeds.add(feed.id);
    }
    void (async () => {
      const outcome = await checkFollowedFeeds(feeds, {
        api,
        followedFeedStore,
        captureStore,
        overviewStore,
        now: () => new Date(),
        newId: () => globalThis.crypto.randomUUID(),
        warn: (warning) => reporter.warn(warning),
      });
      analytics.feeds.check.finished({ plan, feeds: feeds.length, ...outcome });
      void queryClient.invalidateQueries({ queryKey: feedKeys.all });
      if (outcome.arrived > 0 || outcome.dropped > 0) {
        void queryClient.invalidateQueries({ queryKey: captureKeys.all });
      }
    })();
  }, [
    api,
    followed.isSuccess,
    followed.data,
    library,
    followedFeedStore,
    captureStore,
    overviewStore,
    queryClient,
    reporter,
    analytics,
    plan,
  ]);
};
