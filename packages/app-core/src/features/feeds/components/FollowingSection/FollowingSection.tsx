import { useMemo, useRef, useState, type FormEvent } from "react";
import { MOST_FEEDS_FOLLOWED, type FeedKind } from "@overview/domain";
import { useIsPanel } from "../../../../app/LayoutContext.js";
import { StrokeIcon, type StrokeIconName } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { useIsPhone } from "../../../../util/useIsPhone.js";
import { useAnalytics } from "../../../analytics/AnalyticsContext.js";
import { useCaptureQueueQuery } from "../../../captureQueue/queries/captureQueueQuery.js";
import { useNewOverviewRunController } from "../../../newOverview/NewOverviewRunContext.js";
import { youTubeLink } from "../../../newOverview/util/parseYouTubeUrl.js";
import { useOverviewsWithStateQuery } from "../../../overviews/queries/overviewsWithStateQuery.js";
import { readableEntries } from "../../../overviews/types/LibraryEntry.js";
import { FollowPlaylistDialog } from "../../../playlists/components/FollowPlaylistDialog/FollowPlaylistDialog.js";
import type { PlaylistTarget } from "../../../playlists/components/PlaylistFollowFlow/PlaylistFollowFlow.js";
import { FollowedPlaylistRows } from "../../../playlists/components/FollowedPlaylistRows/FollowedPlaylistRows.js";
import { PlaylistFollowFlow } from "../../../playlists/components/PlaylistFollowFlow/PlaylistFollowFlow.js";
import { settingsTargetOf } from "../../../playlists/util/settingsTargetOf.js";
import { useFollowedPlaylistsQuery } from "../../../playlists/queries/followedPlaylistsQuery.js";
import { usePlan } from "../../../plus/usePlan.js";
import { useSetFeedChoiceMutation, useUnfollowFeedMutation } from "../../mutations/useFeedSettingsMutations.js";
import { useFeedChecksQuery } from "../../queries/feedChecksQuery.js";
import { useFollowedFeedsQuery } from "../../queries/followedFeedsQuery.js";
import { FEED_KIND_ICON } from "../../util/feedKindCopy.js";
import { FeedFollowFlow } from "../FeedFollowFlow/FeedFollowFlow.js";
import { FollowedFeedRow } from "../FollowedFeedRow/FollowedFeedRow.js";
import styles from "./FollowingSection.module.scss";
import { followingSectionTestIds } from "./FollowingSectionTestIds.js";

const SECTIONS: ReadonlyArray<{ kind: FeedKind; title: string }> = [
  { kind: "podcast", title: "Podcasts" },
  { kind: "youTubeChannel", title: "YouTube channels" },
  { kind: "blog", title: "Blogs" },
];

const EMPTY_LINES: ReadonlyArray<{ icon: StrokeIconName; text: string }> = [
  { icon: FEED_KIND_ICON.podcast, text: "A podcast: paste its Apple, Spotify or feed link" },
  { icon: FEED_KIND_ICON.youTubeChannel, text: "A YouTube channel: paste the channel’s link" },
  { icon: FEED_KIND_ICON.blog, text: "A blog or newsletter: paste its address" },
  { icon: "listPlay", text: "A YouTube playlist: paste the playlist’s link" },
];

const isLink = (value: string): boolean => {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

// Designs 219i–219j: one page for everything followed, replacing Settings › YouTube playlists.
export const FollowingSection = () => {
  const analytics = useAnalytics();
  const { plan } = usePlan();
  const isPanel = useIsPanel();
  const isPhone = useIsPhone();
  const stacked = isPanel || isPhone;
  const feeds = useFollowedFeedsQuery();
  const checks = useFeedChecksQuery();
  const playlists = useFollowedPlaylistsQuery();
  const queue = useCaptureQueueQuery();
  const overviews = useOverviewsWithStateQuery();
  const setChoice = useSetFeedChoiceMutation();
  const unfollow = useUnfollowFeedMutation();
  const { openWith } = useNewOverviewRunController();
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState(false);
  const [feedLink, setFeedLink] = useState<string | null>(null);
  const [pastedPlaylist, setPastedPlaylist] = useState<{ target: PlaylistTarget; url: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const now = new Date();
  const followedFeeds = feeds.data ?? [];
  const followedPlaylists = playlists.data ?? [];

  const madeFrom = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { overview } of readableEntries(overviews.data ?? [])) {
      if (overview.fromFeed != null) {
        counts.set(overview.fromFeed.id, (counts.get(overview.fromFeed.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [overviews.data]);
  const waitingFrom = (feedId: string) =>
    (queue.data ?? []).filter((capture) => capture.status === "waiting" && capture.fromFeed?.id === feedId).length;

  const follow = (event: FormEvent) => {
    event.preventDefault();
    const playlist = settingsTargetOf(link);
    if (playlist !== null) {
      setLinkError(false);
      setPastedPlaylist({ target: playlist, url: link.trim() });
      return;
    }
    if (!isLink(link) || youTubeLink(link)?.kind === "video") {
      setLinkError(true);
      return;
    }
    setLinkError(false);
    setFeedLink(link.trim());
  };
  const finish = () => {
    setFeedLink(null);
    setPastedPlaylist(null);
    setLink("");
    requestAnimationFrame(() => field.current?.focus());
  };

  if (isPanel && pastedPlaylist !== null) {
    return (
      <div className={styles.inline} data-testid={followingSectionTestIds.inlineFlow}>
        <button type="button" className={styles.inlineBack} onClick={finish} data-testid={followingSectionTestIds.inlineBack}>
          <StrokeIcon name="arrowLeft" size={14} />
          Following
        </button>
        <PlaylistFollowFlow
          target={pastedPlaylist.target}
          pastedUrl={pastedPlaylist.url}
          from="settings"
          stacked
          onJustThisVideo={null}
          onPasteAnother={finish}
          onDone={finish}
        />
      </div>
    );
  }

  const nothingFollowed = feeds.isSuccess && playlists.isSuccess && followedFeeds.length === 0 && followedPlaylists.length === 0;

  return (
    <div className={styles.root} data-testid={followingSectionTestIds.root}>
      {!nothingFollowed && !isPanel && (
        <p className={styles.intro}>
          Shows, channels, blogs and playlists you follow. New ones wait in your queue until you choose them, and use nothing until then.
          Checked when you open the app.
        </p>
      )}
      <form className={styles.paste} onSubmit={follow} aria-label="Follow something new" noValidate>
        <StrokeIcon name="link" size={16} />
        <label className={styles.hidden} htmlFor="follow-link">
          A show, channel, blog or playlist link
        </label>
        <input
          ref={field}
          id="follow-link"
          name="follow-url"
          type="url"
          autoComplete="off"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={styles.input}
          placeholder="Paste a show, channel, blog or playlist link"
          value={link}
          onChange={(event) => setLink(event.target.value)}
          data-testid={followingSectionTestIds.linkInput}
        />
        <button type="submit" className={styles.followButton} data-testid={followingSectionTestIds.follow}>
          Follow
        </button>
      </form>
      {linkError && (
        <p className={styles.error} role="alert" data-testid={followingSectionTestIds.linkError}>
          That link isn’t something we can follow. Paste a podcast, a YouTube channel, a blog’s address or its feed.
        </p>
      )}

      {nothingFollowed ? (
        <div className={styles.empty} data-testid={followingSectionTestIds.empty}>
          <h3>Follow what you never quite get to.</h3>
          <p>
            A show you mean to listen to, a channel you mean to watch, a newsletter that piles up. New ones wait in your queue, free until
            you choose one.
          </p>
          <ul>
            {EMPTY_LINES.map(({ icon, text }) => (
              <li key={text}>
                <StrokeIcon name={icon} size={15} />
                {text}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className={styles.count} data-testid={followingSectionTestIds.count}>
          Following {followedFeeds.length.toLocaleString("en-GB")} of {MOST_FEEDS_FOLLOWED} feeds <small>· playlists don’t count</small>
        </p>
      )}

      {SECTIONS.map(({ kind, title }) => {
        const ofKind = followedFeeds.filter((feed) => feed.kind === kind);
        if (ofKind.length === 0) {
          return null;
        }
        return (
          <section key={kind} className={styles.section} aria-label={title} data-testid={followingSectionTestIds.section(kind)}>
            <h3>
              <StrokeIcon name={FEED_KIND_ICON[kind]} size={15} />
              {title} <small>· {ofKind.length.toLocaleString("en-GB")}</small>
            </h3>
            <ul className={styles.list}>
              {ofKind.map((feed) => {
                const waiting = waitingFrom(feed.id);
                return (
                  <FollowedFeedRow
                    key={feed.id}
                    feed={feed}
                    check={checks.data?.get(feed.id) ?? null}
                    made={madeFrom.get(feed.id) ?? 0}
                    waiting={waiting}
                    stacked={stacked}
                    asSheet={isPhone && !isPanel}
                    now={now}
                    onPace={(pace) => {
                      analytics.feeds.settings.paceChanged({ plan, kind: feed.kind, pace, waiting });
                      setChoice.mutate({ feed, pace });
                    }}
                    onOrder={(order) => {
                      analytics.feeds.settings.orderChanged({ plan, kind: feed.kind, order });
                      setChoice.mutate({ feed, order });
                    }}
                    onUnfollow={() =>
                      unfollow.mutate(feed.id, {
                        onSuccess: ({ waitingRemoved }) => {
                          analytics.feeds.settings.unfollowed({ plan, kind: feed.kind, waitingRemoved });
                          requestAnimationFrame(() => field.current?.focus());
                        },
                      })
                    }
                  />
                );
              })}
            </ul>
          </section>
        );
      })}

      {followedPlaylists.length > 0 && (
        <section className={styles.section} aria-label="YouTube playlists" data-testid={followingSectionTestIds.section("playlists")}>
          <h3>
            <StrokeIcon name="listPlay" size={15} />
            YouTube playlists <small>· {followedPlaylists.length.toLocaleString("en-GB")}</small>
          </h3>
          <FollowedPlaylistRows onUnfollowed={() => requestAnimationFrame(() => field.current?.focus())} />
        </section>
      )}

      {feedLink !== null && (
        <FeedFollowFlow
          open
          link={feedLink}
          from="settings"
          backTo={isPanel ? "Following" : null}
          onClose={finish}
          onFollowed={finish}
          onMakeOverview={
            isPanel
              ? null
              : (page) => {
                  finish();
                  openWith(page);
                }
          }
          onOpenSettings={null}
        />
      )}
      {!isPanel && <FollowPlaylistDialog pasted={pastedPlaylist} onClose={finish} />}
    </div>
  );
};
