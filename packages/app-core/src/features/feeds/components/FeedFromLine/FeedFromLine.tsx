import type { FeedKind, Overview } from "@overview/domain";
import { Routes } from "../../../../app/Routes.js";
import { PageLink } from "../../../../components/shared/PageLink/PageLink.js";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { useAnalytics } from "../../../analytics/AnalyticsContext.js";
import { usePlan } from "../../../plus/usePlan.js";
import { useFollowedFeedsQuery } from "../../queries/followedFeedsQuery.js";
import { FEED_KIND_ICON } from "../../util/feedKindCopy.js";
import styles from "./FeedFromLine.module.scss";
import { feedFromLineTestIds } from "./FeedFromLineTestIds.js";

const KIND_AFTER_NAME: Record<FeedKind, string> = { podcast: "podcast", youTubeChannel: "YouTube channel", blog: "blog" };

// Design 219k: stored on the overview, so it outlives unfollowing; Manage only while followed.
export const FeedFromLine = ({ overview }: { overview: Overview }) => {
  const analytics = useAnalytics();
  const { plan } = usePlan();
  const followed = useFollowedFeedsQuery();
  const origin = overview.fromFeed ?? null;
  if (origin === null) {
    return null;
  }
  const following = (followed.data ?? []).some((feed) => feed.id === origin.id);
  const kind = KIND_AFTER_NAME[origin.kind];

  return (
    <p className={styles.root} data-testid={feedFromLineTestIds.root}>
      <span className={styles.icon} aria-hidden="true">
        <StrokeIcon name={FEED_KIND_ICON[origin.kind]} size={15} />
      </span>
      <span>
        {origin.title === null ? (
          `From a ${kind} you follow`
        ) : (
          <>
            From <span className={styles.name}>{origin.title}</span> {kind}
          </>
        )}
      </span>
      {following && (
        <>
          <span aria-hidden="true">·</span>
          <PageLink
            className={styles.manage}
            to={Routes.settingsSection("following")}
            aria-label="Manage what you follow"
            onClick={() => analytics.feeds.fromLine.manageChosen({ plan })}
            data-testid={feedFromLineTestIds.manageLink}
          >
            Manage
          </PageLink>
        </>
      )}
    </p>
  );
};
