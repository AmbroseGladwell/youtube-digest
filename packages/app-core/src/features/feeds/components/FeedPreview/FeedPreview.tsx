import type { ReactNode } from "react";
import type { FeedOrder, FeedSnapshot, PlaylistPace } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { PACE_LABEL } from "../../../playlists/util/paceCopy.js";
import { formatCount } from "../../../playlists/util/tokenEstimate.js";
import { feedEntryLine } from "../../util/feedEntryLine.js";
import { FEED_KIND_ICON, FEED_KIND_LABEL, FEED_KIND_NOUN } from "../../util/feedKindCopy.js";
import { FEED_ORDER_LABEL, paceSummary } from "../../util/feedPaceCopy.js";
import type { FeedPreview as FeedPreviewFacts } from "../../util/feedPreview.js";
import { FeedArt } from "../FeedArt/FeedArt.js";
import styles from "./FeedPreview.module.scss";
import { feedPreviewTestIds } from "./FeedPreviewTestIds.js";

export interface AlreadyFollowing {
  pace: PlaylistPace;
  order: FeedOrder;
  waiting: number;
}

export interface FeedPreviewProps {
  snapshot: FeedSnapshot;
  facts: FeedPreviewFacts;
  pace: PlaylistPace;
  order: FeedOrder;
  already: AlreadyFollowing | null;
  stacked: boolean;
  titleId: string;
  // On a phone the summary sits in the sheet's fixed foot, above the actions (219a, phone).
  summaryInFoot: boolean;
  onChange: () => void;
}

const siteName = (siteUrl: string): string => new URL(siteUrl).hostname.replace(/^www\./, "");

// Designs 219a and 219c: the source, counted facts, how it will be made, its latest three.
export const FeedPreview = ({ snapshot, facts, pace, order, already, stacked, titleId, summaryInFoot, onChange }: FeedPreviewProps) => {
  const noun = FEED_KIND_NOUN[snapshot.kind];
  const title = snapshot.title ?? siteName(snapshot.feedUrl);
  return (
    <div className={styles.root} data-testid={feedPreviewTestIds.root}>
      <span className={styles.kind} data-testid={feedPreviewTestIds.kind}>
        <StrokeIcon name={FEED_KIND_ICON[snapshot.kind]} size={15} />
        {FEED_KIND_LABEL[snapshot.kind]}
      </span>
      <div className={styles.head}>
        <FeedArt kind={snapshot.kind} imageUrl={snapshot.imageUrl} size="head" />
        <div className={styles.headText}>
          <h2
            id={titleId}
            tabIndex={-1}
            className={`${styles.title} ${stacked ? styles.titleStacked : ""}`}
            data-testid={feedPreviewTestIds.title}
          >
            {title}
          </h2>
          {snapshot.siteUrl !== null && (
            <span className={styles.site}>
              <a href={snapshot.siteUrl} target="_blank" rel="noreferrer">
                {siteName(snapshot.siteUrl)}
                <span className={styles.hidden}> (opens in a new tab)</span>
              </a>
              <StrokeIcon name="openOut" size={12} />
            </span>
          )}
        </div>
      </div>
      <div className={styles.card}>
        {already === null ? (
          <div data-testid={feedPreviewTestIds.facts}>
            <p>
              <b>
                {formatCount(facts.inFeed)} {facts.onlyTheLatest ? "latest " : ""}
                {facts.inFeed === 1 ? noun.one : noun.many}
              </b>{" "}
              in the feed
            </p>
            <p>
              {facts.held > 0 ? (
                <>
                  <b>{formatCount(facts.held)}</b> already in your library or queue, so {facts.held === 1 ? "it’s" : "they’re"} skipped
                </>
              ) : (
                "None in your library or queue yet"
              )}
            </p>
          </div>
        ) : (
          <p data-testid={feedPreviewTestIds.facts}>
            <b>You already follow {title}.</b> {PACE_LABEL[already.pace]} · {FEED_ORDER_LABEL[already.order].toLowerCase()} ·{" "}
            {formatCount(already.waiting)} waiting.
          </p>
        )}
        {already === null && (
          <>
            <hr className={styles.rule} />
            <div className={styles.choice} data-testid={feedPreviewTestIds.paceLine}>
              <StrokeIcon name="gauge" size={15} />
              <span className={styles.choiceText}>
                <b>Pace:</b> {PACE_LABEL[pace]}
                {pace === "whenChosen" ? " · the default for feeds" : ""}
              </span>
              <button
                type="button"
                className={styles.change}
                aria-label={`Change pace and order for ${title}`}
                onClick={onChange}
                data-testid={feedPreviewTestIds.change}
              >
                Change
              </button>
            </div>
            <div className={styles.choice} data-testid={feedPreviewTestIds.orderLine}>
              <StrokeIcon name="sortNewest" size={15} />
              <span className={styles.choiceText}>
                <b>Order:</b> {FEED_ORDER_LABEL[order]}
              </span>
              <button type="button" className={styles.change} aria-label={`Change order for ${title}`} onClick={onChange}>
                Change
              </button>
            </div>
          </>
        )}
      </div>
      {facts.latest.length > 0 && (
        <div className={styles.latest}>
          <p className={styles.label}>Latest</p>
          <ul className={styles.entries} data-testid={feedPreviewTestIds.latest}>
            {facts.latest.map((entry) => (
              <li key={entry.id} className={styles.entry}>
                <FeedArt kind={snapshot.kind} imageUrl={entry.imageUrl} size="entry" />
                <span className={styles.entryText}>
                  <b>{entry.title ?? "Untitled"}</b>
                  <span>{feedEntryLine(entry)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {already === null && !summaryInFoot && <FeedSummary snapshot={snapshot} facts={facts} pace={pace} order={order} />}
    </div>
  );
};

export interface FeedSummaryProps {
  snapshot: FeedSnapshot;
  facts: FeedPreviewFacts;
  pace: PlaylistPace;
  order: FeedOrder;
}

// Follows pace and order, announced politely when either changes (219a).
export const FeedSummary = ({ snapshot, facts, pace, order }: FeedSummaryProps) => (
  <p className={styles.summary} aria-live="polite" data-testid={feedPreviewTestIds.summary}>
    {facts.backfill.length === 0
      ? "Nothing new to add: the latest are already in your library."
      : paceSummary(pace, order, FEED_KIND_NOUN[snapshot.kind])}
  </p>
);

export interface FeedPreviewFootProps {
  summary: ReactNode;
  backfill: number;
  already: boolean;
  busy: boolean;
  stacked: boolean;
  onFollow: (backfill: boolean) => void;
  onDone: () => void;
}

// No Cancel: ×, Escape, the backdrop and dragging the sheet close it (219a).
export const FeedPreviewFoot = ({ summary, backfill, already, busy, stacked, onFollow, onDone }: FeedPreviewFootProps) => (
  <div className={styles.foot}>
    {summary}
    <div className={`${styles.actions} ${stacked ? styles.actionsStacked : ""}`}>
      {backfill > 0 && (
        <button
          type="button"
          className={styles.primary}
          disabled={busy}
          onClick={() => onFollow(true)}
          data-testid={feedPreviewTestIds.backfill}
        >
          {backfill === 1 ? "Add the latest to my queue" : `Add the latest ${backfill} to my queue`}
        </button>
      )}
      {already ? (
        <button type="button" className={styles.ghost} onClick={onDone} data-testid={feedPreviewTestIds.done}>
          Done
        </button>
      ) : (
        <button
          type="button"
          className={backfill > 0 ? styles.secondary : styles.primary}
          disabled={busy}
          onClick={() => onFollow(false)}
          data-testid={feedPreviewTestIds.onlyNew}
        >
          Only new ones from now on
        </button>
      )}
    </div>
  </div>
);
