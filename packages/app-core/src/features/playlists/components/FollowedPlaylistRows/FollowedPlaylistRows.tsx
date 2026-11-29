import { useMemo } from "react";
import { DEFAULT_PLAYLIST_ORDER, DEFAULT_PLAYLIST_PACE, PLAYLIST_ORDERS, PLAYLIST_PACES } from "@overview/domain";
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
import { useUpdateSettingsMutation } from "../../../settings/mutations/useUpdateSettingsMutation.js";
import { useSettingsQuery } from "../../../settings/queries/settingsQuery.js";
import { ORDER_LABEL } from "../../util/orderCopy.js";
import { PACE_LABEL } from "../../util/paceCopy.js";
import { ChoicePicker } from "../ChoicePicker/ChoicePicker.js";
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
  const updateSettings = useUpdateSettingsMutation();
  const settings = useSettingsQuery().data;
  const now = new Date();
  const stacked = isPanel || isPhone;
  const asSheet = isPhone && !isPanel;
  const defaultsFoot = "Saved as soon as you choose. Playlists you already follow keep their own.";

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
      <div className={styles.defaults} data-testid={followedPlaylistRowsTestIds.defaults}>
        <span className={styles.defaultsText}>New playlists start at</span>
        <span className={styles.defaultsPills}>
          <ChoicePicker
            choice={settings?.defaultPlaylistPace ?? DEFAULT_PLAYLIST_PACE}
            choices={PLAYLIST_PACES}
            labelOf={(pace) => PACE_LABEL[pace]}
            name="pace"
            title="Pace"
            subject="new playlists"
            icon="gauge"
            asSheet={asSheet}
            sheetFoot={defaultsFoot}
            stacked={stacked}
            tinted
            onChange={(pace) => {
              analytics.playlists.settings.defaultPaceChanged({ pace });
              updateSettings.mutate({ defaultPlaylistPace: pace });
            }}
          />
          <ChoicePicker
            choice={settings?.defaultPlaylistOrder ?? DEFAULT_PLAYLIST_ORDER}
            choices={PLAYLIST_ORDERS}
            labelOf={(order) => ORDER_LABEL[order]}
            name="order"
            title="Order"
            subject="new playlists"
            icon="sort"
            asSheet={asSheet}
            sheetFoot={defaultsFoot}
            stacked={stacked}
            tinted
            onChange={(order) => {
              analytics.playlists.settings.defaultOrderChanged({ order });
              updateSettings.mutate({ defaultPlaylistOrder: order });
            }}
          />
        </span>
      </div>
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
            stacked={stacked}
            asSheet={asSheet}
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
