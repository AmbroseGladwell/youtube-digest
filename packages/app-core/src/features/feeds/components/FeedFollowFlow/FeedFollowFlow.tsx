import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_FEED_ORDER,
  DEFAULT_FEED_PACE,
  MOST_FEEDS_FOLLOWED,
  type FeedOrder,
  type FeedRead,
  type FeedSnapshot,
  type PlaylistPace,
} from "@overview/domain";
import { isSyncRequestError } from "@overview/sync";
import { BottomSheet } from "../../../../components/shared/BottomSheet/BottomSheet.js";
import { useStores } from "../../../../stores/StoresContext.js";
import { useIsPhone } from "../../../../util/useIsPhone.js";
import { useAnalytics } from "../../../analytics/AnalyticsContext.js";
import { useCaptureQueueQuery } from "../../../captureQueue/queries/captureQueueQuery.js";
import { PastedLink } from "../../../playlists/components/PastedLink/PastedLink.js";
import { libraryVideoIds } from "../../../playlists/util/knownVideoIds.js";
import { usePlan } from "../../../plus/usePlan.js";
import { useFollowFeedMutation } from "../../mutations/useFollowFeedMutation.js";
import { useFeedLookupQuery } from "../../queries/feedLookupQuery.js";
import { useFollowedFeedsQuery } from "../../queries/followedFeedsQuery.js";
import { feedPreview, type FeedPreview as FeedPreviewFacts } from "../../util/feedPreview.js";
import { keyedFeedEntries } from "../../util/keyedFeedEntries.js";
import { FeedChoices } from "../FeedChoices/FeedChoices.js";
import { FeedMessage, FeedMessageAction } from "../FeedMessage/FeedMessage.js";
import { FeedPreview, FeedPreviewFoot, FeedSummary } from "../FeedPreview/FeedPreview.js";
import styles from "./FeedFollowFlow.module.scss";
import { feedFollowFlowTestIds } from "./FeedFollowFlowTestIds.js";

export type FeedFollowEntry = "dialog" | "home" | "settings";

export type FeedRefusal = Extract<FeedRead, { status: "failed" }>["reason"] | "gone" | "atTheLimit" | "lookupFailed";

export interface FeedFollowFlowProps {
  open: boolean;
  link: string;
  from: FeedFollowEntry;
  // Opened from a Just now row: back returns there, labelled with it (219d).
  backTo: string | null;
  onClose: () => void;
  onFollowed: () => void;
  // Absent where there's no overview to make from here.
  onMakeOverview: ((link: string) => void) | null;
  onOpenSettings: (() => void) | null;
}

const TITLE_ID = "feed-follow-title";

const hostOf = (link: string): string => {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
};

const refusalOf = (lookup: ReturnType<typeof useFeedLookupQuery>): FeedRefusal | null => {
  if (lookup.isError) {
    return isSyncRequestError(lookup.error) && lookup.error.code === "too_many_requests" ? "busy" : "lookupFailed";
  }
  if (lookup.data?.status === "failed") {
    return lookup.data.reason;
  }
  return lookup.data?.status === "read" && lookup.data.feed.freshness === "gone" ? "gone" : null;
};

interface Copy {
  heading: string;
  detail: string;
  warning?: boolean;
}

// The words are the design's: docs/features/followed-feeds.md, "Following from a link" (219c).
const refusalCopy = (refusal: FeedRefusal, host: string): Copy => {
  switch (refusal) {
    case "busy":
      return { heading: "We’re reading a lot of feeds right now.", detail: "Try again in a few minutes. Nothing was followed." };
    case "unreachable":
    case "lookupFailed":
      return { heading: `We couldn’t reach ${host} just now.`, detail: "It may be down for a moment. Nothing was followed." };
    case "gone":
    case "closed":
    case "missing":
      return { heading: "This feed has gone.", detail: `${host} says it no longer exists, so there’s nothing to follow.`, warning: true };
    case "atTheLimit":
      return {
        heading: `You follow ${MOST_FEEDS_FOLLOWED} feeds, the most there can be.`,
        detail: "Unfollow one in Settings to follow this.",
      };
    case "noFeedOnPage":
      return {
        heading: "This site doesn’t name a feed, so there’s nothing to follow.",
        detail: "You can still make an overview of this page.",
      };
    case "noPublicFeed":
      return { heading: "This show has no public feed, so there’s nothing to follow.", detail: "It may be on Spotify alone." };
    case "notAFeed":
      return {
        heading: "That link isn’t something we can follow.",
        detail: "Paste a podcast, a YouTube channel, a blog’s address or its feed.",
      };
  }
};

export const FeedFollowFlow = ({ open, link, from, backTo, onClose, onFollowed, onMakeOverview, onOpenSettings }: FeedFollowFlowProps) => {
  const phone = useIsPhone();
  const analytics = useAnalytics();
  const { plan } = usePlan();
  const { overviewStore, captureStore } = useStores();
  const lookup = useFeedLookupQuery(link);
  const followed = useFollowedFeedsQuery();
  const queue = useCaptureQueueQuery();
  const follow = useFollowFeedMutation();
  const [pace, setPace] = useState<PlaylistPace>(DEFAULT_FEED_PACE);
  const [order, setOrder] = useState<FeedOrder>(DEFAULT_FEED_ORDER);
  const [choosing, setChoosing] = useState(false);
  const [facts, setFacts] = useState<FeedPreviewFacts | null>(null);
  const followedIt = useRef(false);

  const snapshot: FeedSnapshot | null = lookup.data?.status === "read" ? lookup.data.feed : null;
  const already = snapshot === null ? undefined : (followed.data ?? []).find((feed) => feed.feedUrl === snapshot.feedUrl);
  const lookupRefusal = refusalOf(lookup);
  const atTheLimit = snapshot !== null && already === undefined && (followed.data ?? []).length >= MOST_FEEDS_FOLLOWED;
  const refusal: FeedRefusal | null = lookupRefusal ?? (atTheLimit ? "atTheLimit" : null);

  useEffect(() => {
    if (snapshot === null) {
      setFacts(null);
      return;
    }
    let current = true;
    void (async () => {
      const [keyed, held, captures] = await Promise.all([
        keyedFeedEntries(snapshot),
        libraryVideoIds(overviewStore),
        captureStore.listCaptures(),
      ]);
      if (current) {
        setFacts(feedPreview(snapshot, keyed, new Set([...held, ...captures.map(({ sourceKey }) => sourceKey)])));
      }
    })();
    return () => {
      current = false;
    };
  }, [snapshot, overviewStore, captureStore]);

  useEffect(() => {
    if (refusal !== null) {
      analytics.feeds.preview.refused({ plan, from, reason: refusal });
    }
  }, [refusal]);

  const stepOf = (): string => {
    if (refusal !== null) {
      return `refused:${refusal}`;
    }
    if (choosing) {
      return "choosing";
    }
    return facts === null ? "lookingUp" : "preview";
  };
  const step = stepOf();
  useEffect(() => {
    if (step !== "lookingUp") {
      document.getElementById(TITLE_ID)?.focus();
    }
  }, [step]);

  const close = () => {
    if (!followedIt.current) {
      analytics.feeds.preview.closed({ plan, from });
    }
    onClose();
  };

  const followNow = (backfill: boolean) => {
    if (snapshot === null || facts === null) {
      return;
    }
    const queuedEntries = backfill ? facts.backfill : [];
    follow.mutate(
      { snapshot, backfill: queuedEntries, pace, order },
      {
        onSuccess: ({ queued }) => {
          followedIt.current = true;
          analytics.feeds.preview.followed({
            plan,
            from,
            kind: snapshot.kind,
            backfill,
            queued,
            pace,
            paceIsDefault: pace === DEFAULT_FEED_PACE,
            order,
          });
          onFollowed();
        },
      },
    );
  };

  const host = hostOf(snapshot?.siteUrl ?? link);
  let body: ReactNode;
  let foot: ReactNode = null;
  if (refusal !== null) {
    const copy = refusalCopy(refusal, host);
    const action = (name: string, primary: boolean, label: string, onClick: () => void) => (
      <FeedMessageAction key={name} primary={primary} onClick={onClick} testId={feedFollowFlowTestIds.action(name)}>
        {label}
      </FeedMessageAction>
    );
    const retry = refusal === "unreachable" || refusal === "lookupFailed";
    const toOverview = (refusal === "noFeedOnPage" || refusal === "notAFeed") && onMakeOverview !== null;
    body = (
      <>
        {from !== "settings" && backTo === null && (
          <>
            <p className={styles.createHeading} aria-hidden="true">
              Make an overview
            </p>
            <PastedLink url={link} label="Link" />
          </>
        )}
        <FeedMessage
          heading={copy.heading}
          detail={copy.detail}
          warning={copy.warning === true}
          titleId={TITLE_ID}
          actions={[
            retry ? action("tryAgain", true, "Try again", () => void lookup.refetch()) : null,
            refusal === "atTheLimit" && onOpenSettings !== null ? action("openSettings", true, "Open Settings", onOpenSettings) : null,
            toOverview ? action("makeOverview", true, "Make an overview of it", () => onMakeOverview(link)) : null,
            action("cancel", false, refusal === "busy" ? "OK" : "Cancel", close),
          ]}
        />
      </>
    );
  } else if (snapshot === null || facts === null) {
    body = (
      <p className={styles.status} role="status" data-testid={feedFollowFlowTestIds.lookingUp}>
        <span className={styles.dot} aria-hidden="true" />
        Looking up {host}…
      </p>
    );
  } else if (choosing) {
    body = <FeedChoices kind={snapshot.kind} pace={pace} order={order} titleId={TITLE_ID} onPace={setPace} onOrder={setOrder} />;
    foot = (
      <div className={styles.choicesFoot}>
        <button
          type="button"
          className={styles.done}
          onClick={() => setChoosing(false)}
          data-testid={feedFollowFlowTestIds.action("choicesDone")}
        >
          Done
        </button>
      </div>
    );
  } else {
    const waiting =
      already === undefined
        ? 0
        : (queue.data ?? []).filter((capture) => capture.fromFeed?.id === already.id && capture.status === "waiting").length;
    body = (
      <FeedPreview
        snapshot={snapshot}
        facts={facts}
        pace={pace}
        order={order}
        already={already === undefined ? null : { pace: already.pace, order: already.order, waiting }}
        stacked={phone}
        titleId={TITLE_ID}
        summaryInFoot={phone}
        onChange={() => setChoosing(true)}
      />
    );
    foot = (
      <FeedPreviewFoot
        summary={phone && already === undefined ? <FeedSummary snapshot={snapshot} facts={facts} pace={pace} order={order} /> : null}
        backfill={facts.backfill.length}
        already={already !== undefined}
        busy={follow.isPending}
        stacked={phone}
        onFollow={followNow}
        onDone={close}
      />
    );
  }

  return (
    <BottomSheet
      open={open}
      title="Follow"
      head={null}
      labelledBy={TITLE_ID}
      onClose={close}
      {...(choosing
        ? { onBack: () => setChoosing(false), onEscape: () => setChoosing(false), backLabel: snapshot?.title ?? "the preview" }
        : {})}
      {...(!choosing && backTo !== null ? { onBack: close, backLabel: backTo } : {})}
      {...(phone && foot !== null ? { foot } : {})}
      wide="dialog"
      width="35rem"
      testId={feedFollowFlowTestIds.sheet}
    >
      <div className={styles.root}>
        {body}
        {!phone && foot}
        {follow.isError && (
          <p className={styles.error} role="alert" data-testid={feedFollowFlowTestIds.followError}>
            It couldn’t be followed. Try again.
          </p>
        )}
      </div>
    </BottomSheet>
  );
};
