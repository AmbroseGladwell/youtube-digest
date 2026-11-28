import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import type { NewOverviewRun } from "../../../newOverview/types/NewOverviewRun.js";
import { PACE_LABEL } from "../../../playlists/util/paceCopy.js";
import { useFollowedFeedsQuery } from "../../queries/followedFeedsQuery.js";
import { useFeedApi } from "../../useFeedApi.js";
import { FEED_KIND_ICON, FEED_KIND_LABEL } from "../../util/feedKindCopy.js";
import styles from "./FollowOffer.module.scss";
import { followOfferTestIds } from "./FollowOfferTestIds.js";

export interface FollowOfferProps {
  run: NewOverviewRun;
  onFollow: (feedUrl: string) => void;
}

// Design 219d: quiet, a link not a button, never taking focus from the overview being made.
export const FollowOffer = ({ run, onFollow }: FollowOfferProps) => {
  const available = useFeedApi() !== null;
  const followed = useFollowedFeedsQuery();
  const feedUrl = run.podcast?.feedUrl ?? run.article?.feedUrl ?? null;
  if (!available || feedUrl == null) {
    return null;
  }
  const following = (followed.data ?? []).find((feed) => feed.feedUrl === feedUrl);
  if (following !== undefined) {
    return (
      <span className={styles.following} role="status" data-testid={followOfferTestIds.following}>
        <StrokeIcon name="check" size={13} />
        <span>
          Following <b>{following.title ?? run.podcast?.show ?? run.article?.site}</b> · {FEED_KIND_LABEL[following.kind]} ·{" "}
          {PACE_LABEL[following.pace]}
        </span>
      </span>
    );
  }
  const podcast = run.podcast !== null;
  return (
    <button type="button" className={styles.offer} onClick={() => onFollow(feedUrl)} data-testid={followOfferTestIds.offer}>
      <StrokeIcon name={podcast ? FEED_KIND_ICON.podcast : FEED_KIND_ICON.blog} size={15} />
      {podcast ? "Follow the show" : "Follow this site"}
    </button>
  );
};
