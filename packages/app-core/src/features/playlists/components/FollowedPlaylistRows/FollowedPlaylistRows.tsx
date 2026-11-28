import { useMemo } from "react";
import { useIsPanel } from "../../../../app/LayoutContext.js";
import { useIsPhone } from "../../../../util/useIsPhone.js";
import { useAnalytics } from "../../../analytics/AnalyticsContext.js";
import { useCaptureQueueController } from "../../../captureQueue/CaptureQueueContext.js";
import { useCaptureQueueQuery } from "../../../captureQueue/queries/captureQueueQuery.js";
import { useOverviewsWithStateQuery } from "../../../overviews/queries/overviewsWithStateQuery.js";
import { readableEntries } from "../../../overviews/types/LibraryEntry.js";
import { useSetPlaylistOrderMutation } from "../../mutations/useSetPlaylistOrderMutation.js";
import { useSetPlaylistPaceMutation } from "../../mutations/useSetPlaylistPaceMutation.js";
import { useUnfollowPlaylistMutation } from "../../mutations/useUnfollowPlaylistMutation.js";
import { useFollowedPlaylistsQuery } from "../../queries/followedPlaylistsQuery.js";
import { FollowedPlaylistRow } from "../FollowedPlaylistRow/FollowedPlaylistRow.js";
import styles from "./FollowedPlaylistRows.module.scss";
import { followedPlaylistRowsTestIds } from "./FollowedPlaylistRowsTestIds.js";

// Settings › Following's YouTube playlists (219i); docs/features/playlists.md, "Settings".
export const FollowedPlaylistRows = ({ onUnfollowed }: { onUnfollowed: () => void }) => {
  const analytics = useAnalytics();
  const isPanel = useIsPanel();
  const isPhone = useIsPhone();
  const followed = useFollowedPlaylistsQuery();
  const overviews = useOverviewsWithStateQuery();
  const queue = useCaptureQueueQuery();
  const queueController = useCaptureQueueController();
  const unfollow = useUnfollowPlaylistMutation();
  const setPace = useSetPlaylistPaceMutation();
  const setOrder = useSetPlaylistOrderMutation();
  const now = new Date();

  const overviewCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { overview } of readableEntries(overviews.data ?? [])) {
      if (overview.fromPlaylist !== null) {
        counts.set(overview.fromPlaylist.id, (counts.get(overview.fromPlaylist.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [overviews.data]);

  const waitingFrom = (playlistId: string) =>
    (queue.data ?? []).filter((capture) => capture.status === "waiting" && capture.fromPlaylist?.id === playlistId).length;

  return (
    <>
      {unfollow.isError && (
        <p className={styles.error} role="alert" data-testid={followedPlaylistRowsTestIds.unfollowError}>
          That playlist couldn’t be unfollowed. Try again.
        </p>
      )}
      <ul className={styles.list} aria-label="Followed playlists" data-testid={followedPlaylistRowsTestIds.list}>
        {(followed.data ?? []).map(({ playlist, check }) => (
          <FollowedPlaylistRow
            key={playlist.id}
            playlist={playlist}
            check={check}
            overviews={overviewCounts.get(playlist.id) ?? 0}
            waiting={waitingFrom(playlist.id)}
            madeToday={queueController.madeToday(playlist.id)}
            stacked={isPanel || isPhone}
            asSheet={isPhone && !isPanel}
            now={now}
            onPaceChange={(pace) => setPace.mutate({ playlist, pace })}
            onOrderChange={(order) => setOrder.mutate({ playlist, order })}
            onUnfollow={() =>
              unfollow.mutate(playlist.id, {
                onSuccess: ({ waitingRemoved }) => {
                  analytics.playlists.settings.unfollowed({ waitingRemoved });
                  onUnfollowed();
                },
              })
            }
          />
        ))}
      </ul>
    </>
  );
};
