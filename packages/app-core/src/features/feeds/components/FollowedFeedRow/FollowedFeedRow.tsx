import { useEffect, useRef, useState } from "react";
import type { FeedOrder, FollowedFeed, FollowedFeedCheck, PlaylistPace } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { minutesAgo } from "../../../captureQueue/util/waitingSources.js";
import { ChoicePicker } from "../../../playlists/components/ChoicePicker/ChoicePicker.js";
import { PACE_LABEL } from "../../../playlists/util/paceCopy.js";
import { FEED_KIND_LABEL, FEED_KIND_NOUN } from "../../util/feedKindCopy.js";
import { FEED_ORDER_LABEL, FEED_ORDER_MEANING, FEED_ORDERS, FEED_PACES, paceMenuLine } from "../../util/feedPaceCopy.js";
import { FeedArt } from "../FeedArt/FeedArt.js";
import styles from "./FollowedFeedRow.module.scss";
import { followedFeedRowTestIds } from "./FollowedFeedRowTestIds.js";

export interface FollowedFeedRowProps {
  feed: FollowedFeed;
  check: FollowedFeedCheck | null;
  made: number;
  waiting: number;
  stacked: boolean;
  asSheet: boolean;
  now: Date;
  onPace: (pace: PlaylistPace) => void;
  onOrder: (order: FeedOrder) => void;
  onUnfollow: () => void;
}

const hostOf = (link: string): string => new URL(link).hostname.replace(/^www\./, "");
const count = (n: number) => n.toLocaleString("en-GB");

// Designs 219i–219j: what it is, what waits, its pace and order, and an inline Unfollow.
export const FollowedFeedRow = ({
  feed,
  check,
  made,
  waiting,
  stacked,
  asSheet,
  now,
  onPace,
  onOrder,
  onUnfollow,
}: FollowedFeedRowProps) => {
  const [confirming, setConfirming] = useState(false);
  const confirmText = useRef<HTMLParagraphElement>(null);
  const title = feed.title ?? hostOf(feed.feedUrl);
  const site = hostOf(feed.siteUrl ?? feed.feedUrl);
  const gone = feed.unavailable === "gone";

  useEffect(() => {
    if (confirming) {
      confirmText.current?.focus();
    }
  }, [confirming]);

  if (confirming) {
    return (
      <li className={`${styles.root} ${styles.confirm}`} aria-label={`Unfollow ${title}`} data-testid={followedFeedRowTestIds.confirm}>
        <p ref={confirmText} tabIndex={-1} role="status">
          <b>Unfollow {title}?</b> {waiting === 0 ? "" : `The ${count(waiting)} waiting go. `}Overviews you made stay.
        </p>
        <span className={styles.actions}>
          <button type="button" className={styles.unfollowNow} onClick={onUnfollow} data-testid={followedFeedRowTestIds.confirmUnfollow}>
            Unfollow
          </button>
          <button type="button" className={styles.keep} onClick={() => setConfirming(false)} data-testid={followedFeedRowTestIds.keep}>
            Keep following
          </button>
        </span>
      </li>
    );
  }

  const unfollow = (
    <button
      type="button"
      className={styles.unfollow}
      onClick={() => setConfirming(true)}
      aria-label={`Unfollow ${title}`}
      data-testid={followedFeedRowTestIds.unfollow}
    >
      Unfollow
    </button>
  );
  const noun = FEED_KIND_NOUN[feed.kind];
  const pills = (
    <>
      <ChoicePicker
        choice={feed.pace}
        choices={FEED_PACES}
        labelOf={(pace) => PACE_LABEL[pace]}
        optionDetail={(pace) => paceMenuLine(pace, noun)}
        name="pace"
        title="Pace"
        subject={title}
        icon="gauge"
        asSheet={asSheet}
        sheetFoot="Saved as soon as you choose."
        stacked={stacked}
        tinted
        onChange={onPace}
      />
      <ChoicePicker
        choice={feed.order}
        choices={FEED_ORDERS}
        labelOf={(order) => FEED_ORDER_LABEL[order]}
        optionDetail={(order) => FEED_ORDER_MEANING[order]}
        name="order"
        title="Order"
        subject={title}
        icon="sortNewest"
        asSheet={asSheet}
        sheetFoot="Saved as soon as you choose."
        stacked={stacked}
        tinted
        onChange={onOrder}
      />
    </>
  );

  return (
    <li className={styles.root} data-testid={followedFeedRowTestIds.root}>
      <FeedArt kind={feed.kind} imageUrl={feed.imageUrl} size="row" />
      <span className={styles.text}>
        <b>
          {feed.siteUrl === null ? (
            <span data-testid={followedFeedRowTestIds.title}>{title}</span>
          ) : (
            <a href={feed.siteUrl} target="_blank" rel="noreferrer" data-testid={followedFeedRowTestIds.title}>
              {title}
            </a>
          )}
          <StrokeIcon name="openOut" size={12} />
        </b>
        {gone ? (
          <>
            <span className={styles.gone} data-testid={followedFeedRowTestIds.gone}>
              <StrokeIcon name="alertCircle" size={13} />
              <span>Gone: {site} no longer has a feed, so nothing new will arrive.</span>
            </span>
            <span>
              {count(made)} {made === 1 ? "overview" : "overviews"} made
            </span>
          </>
        ) : (
          <>
            <span data-testid={followedFeedRowTestIds.meta}>
              {FEED_KIND_LABEL[feed.kind]} · {site} · {count(made)} made
            </span>
            <span data-testid={followedFeedRowTestIds.waiting}>
              <strong>{count(waiting)} waiting</strong>
              {check === null ? "" : ` · checked ${minutesAgo(check.checkedAt, now)} on this device`}
            </span>
          </>
        )}
      </span>
      {gone ? (
        unfollow
      ) : (
        <span className={styles.pills}>
          {pills}
          {unfollow}
        </span>
      )}
    </li>
  );
};
