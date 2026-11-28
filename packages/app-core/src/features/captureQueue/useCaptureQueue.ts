import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  queueOriginOf,
  type PlaylistOrder,
  type PlaylistPace,
  type PlaylistUnavailable,
  type QueuedCapture,
  type VideoId,
} from "@overview/domain";
import { isSyncRequestError } from "@overview/sync";
import { useYouTubeFetch } from "../../app/YouTubeFetchContext.js";
import { useAnalytics } from "../analytics/AnalyticsContext.js";
import { usePlan } from "../plus/usePlan.js";
import { useLibraryAccountId } from "../../stores/LibraryAccountContext.js";
import { useStores } from "../../stores/StoresContext.js";
import { providersWithKeys } from "../apiKeys/ApiKeys.js";
import { useApiKeys } from "../apiKeys/useApiKeys.js";
import { useErrorReporter } from "../errors/ErrorReporterContext.js";
import { GenerationCancelledError } from "../newOverview/api/GenerationCancelledError.js";
import type { NewOverviewRun } from "../newOverview/types/NewOverviewRun.js";
import { useGenerationReadiness } from "../newOverview/useGenerationReadiness.js";
import { generationKeys } from "../newOverview/generationKeys.js";
import { useOverviewUsageQuery } from "../newOverview/queries/overviewUsageQuery.js";
import { useLimitMessage } from "../newOverview/useLimitMessage.js";
import { useNextQuota } from "../newOverview/useNextQuota.js";
import type { LimitMessage } from "../newOverview/util/limitMessage.js";
import { monthResetOf } from "../newOverview/util/monthReset.js";
import { useSettingsQuery } from "../settings/queries/settingsQuery.js";
import { useUpdateSettingsMutation } from "../settings/mutations/useUpdateSettingsMutation.js";
import { generationRunStatus } from "../newOverview/util/generationRunStatus.js";
import { overviewKeys } from "../overviews/overviewKeys.js";
import { useOverviewsWithStateQuery } from "../overviews/queries/overviewsWithStateQuery.js";
import { readableEntries } from "../overviews/types/LibraryEntry.js";
import { transcriptKeys } from "../transcripts/transcriptKeys.js";
import { playlistKeys } from "../playlists/playlistKeys.js";
import { useFollowedPlaylistsQuery } from "../playlists/queries/followedPlaylistsQuery.js";
import { useFollowedFeedsQuery } from "../feeds/queries/followedFeedsQuery.js";
import { useQueuedMaker } from "./useQueuedMaker.js";
import { usePlaylistApi } from "../playlists/usePlaylistApi.js";
import { capturesFor } from "../playlists/util/capturesFor.js";
import { knownVideoIds, libraryVideoIds } from "../playlists/util/knownVideoIds.js";
import { newPlaylistEntries } from "../playlists/util/newPlaylistEntries.js";
import { captureQueueKeys } from "./captureQueueKeys.js";
import { readCaptureQueuePreferences, writeCaptureQueuePreferences } from "./captureQueuePreferencesStorage.js";
import { useCaptureQueueQuery } from "./queries/captureQueueQuery.js";
import { useCaptureClaimApi } from "./useCaptureClaimApi.js";
import { claimOrSkip } from "./util/claimOrSkip.js";
import type { CaptureQueueStrip } from "./types/CaptureQueueStrip.js";
import type { QueueHold } from "./types/QueueHold.js";
import { captureQueueStrip, type QueueNotice } from "./util/captureQueueStrip.js";
import { inQueueOrder } from "./util/inQueueOrder.js";
import { madeAlready } from "./util/madeAlready.js";
import { localDayKey, madeTodayByPlaylist, nextLocalMidnight } from "./util/madeTodayByPlaylist.js";
import { makingStep } from "./util/makingStep.js";
import { pacedQueue } from "./util/pacedQueue.js";
import { isQueueHoldReason, queueHoldOf, queueProblemOf } from "./util/queueProblemOf.js";

const CHECKED_NOTICE_MS = 8_000;

type ResumedVia = "reset" | "extension" | "key" | "plan";
const DONE_NOTICE_MS = 10_000;

const stillClaimed = (current: ReadonlyMap<VideoId, number>): ReadonlyMap<VideoId, number> =>
  new Map([...current].filter(([, until]) => until > Date.now()));

const unavailableFor = (code: string | null): PlaylistUnavailable | null => {
  if (code === "playlist_private") {
    return "private";
  }
  return code === "playlist_not_found" ? "gone" : null;
};

const resumeTrigger = (keyChanged: boolean, planChanged: boolean): ResumedVia | null => {
  if (keyChanged) {
    return "key";
  }
  return planChanged ? "plan" : null;
};

export interface QueueMaking {
  capture: QueuedCapture;
  run: NewOverviewRun;
}

export interface CaptureQueueController {
  // False without a server, so nothing about playlists is offered.
  available: boolean;
  // How waiting splits by pace: docs/features/capture-queue.md, "Waiting on a pace".
  waiting: QueuedCapture[];
  ready: QueuedCapture[];
  tomorrow: QueuedCapture[];
  forYou: QueuedCapture[];
  // By the playlist's or feed's id: docs/features/followed-feeds.md, "One queue".
  paceOf: (originId: string) => PlaylistPace;
  orderOf: (originId: string) => PlaylistOrder;
  madeToday: (originId: string) => number;
  attention: QueuedCapture[];
  making: QueueMaking | null;
  strip: CaptureQueueStrip | null;
  paused: boolean;
  needsKey: boolean;
  // When the queue holds, and until when: docs/features/capture-queue.md, "Waiting at a limit".
  hold: QueueHold | null;
  // Set only while the month's limit holds, for the ways round it the strip and page offer.
  limit: LimitMessage | null;
  // True in a shell with no free rung, where the extension would get round a hold.
  viaExtension: boolean;
  setPaused: (paused: boolean) => void;
  remove: (videoId: VideoId) => void;
  makeNow: (videoIds: readonly VideoId[]) => Promise<void>;
  removeMany: (videoIds: readonly VideoId[]) => Promise<void>;
  retry: (videoId: VideoId) => void;
  dismiss: (videoId: VideoId) => void;
  clear: () => Promise<number>;
  dismissStrip: () => void;
}

const HOUR_MS = 3_600_000;
const hoursSince = (iso: string): number => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / HOUR_MS));

export const useCaptureQueue = ({ readerRunActive }: { readerRunActive: boolean }): CaptureQueueController => {
  const { overviewStore, followedPlaylistStore, captureQueueStore } = useStores();
  const accountId = useLibraryAccountId();
  const analytics = useAnalytics();
  const { plan: readerPlan } = usePlan();
  const queryClient = useQueryClient();
  const reporter = useErrorReporter();
  const playlistApi = usePlaylistApi();
  const { apiKeys } = useApiKeys();
  const makeQueued = useQueuedMaker(apiKeys);
  const readiness = useGenerationReadiness();
  const accountNeeded = readiness.accountNeeded;
  const needsKey = !readiness.ready && !accountNeeded;
  const nextQuota = useNextQuota();
  const limit = useLimitMessage();
  const plan = useOverviewUsageQuery().data?.plan ?? null;
  const settings = useSettingsQuery().data;
  const onlyMyKey = settings?.onlyMyKey ?? false;
  const paused = settings?.queuePaused ?? false;
  const updateSettings = useUpdateSettingsMutation();
  const claimApi = useCaptureClaimApi();
  const holder = useRef(globalThis.crypto.randomUUID()).current;
  const [elsewhere, setElsewhere] = useState<ReadonlyMap<VideoId, number>>(new Map());
  const youTubeFetch = useYouTubeFetch();
  const queue = useCaptureQueueQuery();
  const followed = useFollowedPlaylistsQuery();
  const feeds = useFollowedFeedsQuery();
  const overviews = useOverviewsWithStateQuery();

  const [preferences, setPreferences] = useState(() => readCaptureQueuePreferences(accountId));
  const [making, setMaking] = useState<QueueMaking | null>(null);
  const [batch, setBatch] = useState<{ done: number } | null>(null);
  const [notice, setNotice] = useState<QueueNotice | null>(null);
  const [attentionDismissed, setAttentionDismissed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const holding = useRef<QueueHold | null>(null);
  const cancelled = useRef<VideoId | null>(null);
  const waitingCount = useRef(0);
  const checked = useRef<{ library: string; playlists: Set<string> }>({ library: "", playlists: new Set() });

  useEffect(() => setPreferences(readCaptureQueuePreferences(accountId)), [accountId]);

  // Why made videos leave: docs/features/capture-queue.md, "One at a time, in the playlist's order".
  const made = useMemo(() => madeAlready(queue.data ?? [], overviews.data ?? []), [queue.data, overviews.data]);
  const items = useMemo(() => (queue.data ?? []).filter((capture) => !made.has(capture.videoId)), [queue.data, made]);
  const madeKey = [...made].join(" ");
  useEffect(() => {
    if (madeKey === "") {
      return;
    }
    void (async () => {
      for (const videoId of madeKey.split(" ") as VideoId[]) {
        await captureQueueStore.removeQueued(videoId);
      }
      await queryClient.invalidateQueries({ queryKey: captureQueueKeys.all });
    })();
  }, [madeKey, captureQueueStore, queryClient]);
  const attention = items.filter((capture) => capture.status !== "waiting");
  const counted = nextQuota?.kind === "spent" ? nextQuota.resetsOn : null;
  const monthHold = useMemo<QueueHold | null>(
    () => (counted === null ? null : { reason: "monthSpent", resumesAt: monthResetOf(counted, new Date()).getTime() }),
    [counted],
  );
  const hold = monthHold ?? preferences.hold;
  holding.current = preferences.hold;

  // A pace starts again at the reader's midnight, whether or not anything else changes.
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), nextLocalMidnight(now).getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [now]);
  const today = localDayKey(now);
  const chosenToday = useMemo(
    () => new Set(preferences.chosenToday?.day === today ? preferences.chosenToday.videoIds : []),
    [preferences.chosenToday, today],
  );
  const paces = useMemo(
    () =>
      new Map<string, PlaylistPace>([
        ...(followed.data ?? []).map(({ playlist }) => [playlist.id, playlist.pace] as const),
        ...(feeds.data ?? []).map((feed) => [feed.id, feed.pace] as const),
      ]),
    [followed.data, feeds.data],
  );
  const orders = useMemo(
    () =>
      new Map<string, PlaylistOrder>([
        ...(followed.data ?? []).map(({ playlist }) => [playlist.id, playlist.order] as const),
        ...(feeds.data ?? []).map((feed) => [feed.id, feed.order] as const),
      ]),
    [followed.data, feeds.data],
  );
  const orderOf = useCallback((originId: string) => orders.get(originId) ?? "oldestFirst", [orders]);
  const waiting = useMemo(
    () =>
      inQueueOrder(
        items.filter((capture) => capture.status === "waiting"),
        orderOf,
      ),
    [items, orderOf],
  );
  const madeTodayCounts = useMemo(
    () =>
      madeTodayByPlaylist(
        readableEntries(overviews.data ?? []).map(({ overview }) => overview),
        chosenToday,
        now,
      ),
    [overviews.data, chosenToday, now],
  );
  const paceOf = useCallback((originId: string) => paces.get(originId) ?? "asTheyCome", [paces]);
  waitingCount.current = waiting.length;
  const madeToday = useCallback((originId: string) => madeTodayCounts.get(originId) ?? 0, [madeTodayCounts]);
  const paced = pacedQueue(
    waiting,
    (capture) => paceOf(queueOriginOf(capture).id),
    (capture) => madeToday(queueOriginOf(capture).id),
  );

  // Warned once a day for each playlist that has made all its pace allows.
  const reachedPace = useRef(new Set<string>());
  const stillMaking = new Set(paced.ready.map((capture) => queueOriginOf(capture).id));
  const pacedPlaylists = [...new Set(paced.tomorrow.map((capture) => queueOriginOf(capture).id))]
    .filter((playlistId) => !stillMaking.has(playlistId))
    .join(" ");
  useEffect(() => {
    for (const playlistId of pacedPlaylists === "" ? [] : pacedPlaylists.split(" ")) {
      const reached = `${today} ${playlistId}`;
      if (reachedPace.current.has(reached)) {
        continue;
      }
      reachedPace.current.add(reached);
      reporter.warn({
        name: "captureQueuePaced",
        pace: paceOf(playlistId),
        madeToday: madeToday(playlistId),
        waiting: paced.tomorrow.filter((capture) => queueOriginOf(capture).id === playlistId).length,
      });
    }
  }, [pacedPlaylists, today]);

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: captureQueueKeys.all });
  }, [queryClient]);

  const savePreferences = useCallback(
    (patch: Partial<typeof preferences>) =>
      setPreferences((current) => {
        const next = { ...current, ...patch };
        writeCaptureQueuePreferences(accountId, next);
        return next;
      }),
    [accountId],
  );

  // Each playlist once per opening: docs/features/playlists.md, "Checking on opening".
  const libraryKey = `${accountId ?? ""}|${playlistApi?.apiUrl ?? ""}`;
  useEffect(() => {
    if (playlistApi === null || !followed.isSuccess) {
      return;
    }
    if (checked.current.library !== libraryKey) {
      checked.current = { library: libraryKey, playlists: new Set() };
    }
    const playlists = followed.data.map(({ playlist }) => playlist).filter((playlist) => !checked.current.playlists.has(playlist.id));
    if (playlists.length === 0) {
      return;
    }
    for (const playlist of playlists) {
      checked.current.playlists.add(playlist.id);
    }

    void (async () => {
      let queued = 0;
      for (const playlist of playlists) {
        try {
          const lookup = await playlistApi.api.lookup(playlist.id);
          const [check, known] = await Promise.all([
            followedPlaylistStore.getCheck(playlist.id),
            knownVideoIds(overviewStore, captureQueueStore),
          ]);
          const { fresh, seen } = newPlaylistEntries(lookup, playlist, check, known);
          const captures = capturesFor(fresh, { id: lookup.id, title: lookup.title }, new Date());
          await captureQueueStore.enqueue(captures);
          queued += captures.filter((capture) => capture.status === "waiting").length;
          await followedPlaylistStore.saveCheck({ playlistId: playlist.id, seenVideoIds: seen, checkedAt: new Date().toISOString() });
          const changed =
            playlist.unavailable !== null ||
            playlist.title !== lookup.title ||
            playlist.owner !== lookup.owner ||
            playlist.privacy !== lookup.privacy;
          if (changed) {
            await followedPlaylistStore.saveFollowed({
              ...playlist,
              title: lookup.title,
              owner: lookup.owner,
              privacy: lookup.privacy,
              unavailable: null,
            });
          }
        } catch (error) {
          const code = isSyncRequestError(error) ? error.code : null;
          const unavailable = unavailableFor(code);
          if (unavailable !== null && playlist.unavailable !== unavailable) {
            await followedPlaylistStore.saveFollowed({ ...playlist, unavailable });
          }
          reporter.warn({
            name: "playlistCheckFailed",
            outcome: unavailable ?? "failed",
            ...(isSyncRequestError(error) && error.requestId !== undefined ? { requestId: error.requestId } : {}),
            ...(code === null ? {} : { apiErrorCode: code }),
          });
        }
      }
      void queryClient.invalidateQueries({ queryKey: playlistKeys.followed() });
      refresh();
      if (queued > 0) {
        setNotice({ kind: "checked", playlists: playlists.length, queued });
      }
    })();
  }, [
    playlistApi,
    followed.isSuccess,
    followed.data,
    libraryKey,
    followedPlaylistStore,
    overviewStore,
    captureQueueStore,
    queryClient,
    refresh,
    reporter,
  ]);

  useEffect(() => {
    if (notice === null) {
      return;
    }
    const timer = setTimeout(() => setNotice(null), notice.kind === "checked" ? CHECKED_NOTICE_MS : DONE_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const make = useCallback(
    async (capture: QueuedCapture) => {
      if ((await libraryVideoIds(overviewStore)).has(capture.videoId)) {
        await captureQueueStore.removeQueued(capture.videoId);
        await queryClient.invalidateQueries({ queryKey: captureQueueKeys.all });
        return;
      }
      const claim = await claimOrSkip(claimApi, capture.videoId, holder);
      if (claim.made === "elsewhere") {
        setElsewhere((current) => new Map(current).set(capture.videoId, claim.until));
        return;
      }
      cancelled.current = null;
      setAttentionDismissed(false);
      setBatch((current) => current ?? { done: 0 });
      const run: NewOverviewRun = {
        url: capture.url,
        startedAt: Date.now(),
        finishedAt: null,
        video: null,
        article: null,
        podcast: null,
        tiktok: null,
        social: null,
        transcriptWords: null,
        overview: null,
        error: null,
        captureReason: "",
      };
      setMaking({ capture, run });
      try {
        const made = await makeQueued(capture, {
          isCancelled: () => cancelled.current === capture.videoId,
          onProgress: (progress) =>
            setMaking((current) =>
              current?.capture.videoId === capture.videoId ? { ...current, run: { ...current.run, ...progress } } : current,
            ),
        });
        if (capture.chosenAt !== null) {
          setPreferences((current) => {
            const day = localDayKey(new Date());
            const chosen = current.chosenToday?.day === day ? current.chosenToday.videoIds : [];
            const next = { ...current, chosenToday: { day, videoIds: [...chosen, capture.videoId] } };
            writeCaptureQueuePreferences(accountId, next);
            return next;
          });
        }
        if (capture.fromFeed != null) {
          analytics.feeds.entry.made({
            plan: readerPlan,
            kind: capture.fromFeed.kind,
            chosen: capture.chosenAt !== null,
            waitedHours: hoursSince(capture.queuedAt),
            overviewId: made.id,
            ...(made.madeOn?.key === undefined ? {} : { key: made.madeOn.key }),
          });
        }
        await captureQueueStore.removeQueued(capture.videoId);
        setBatch((current) => ({ done: (current?.done ?? 0) + 1 }));
        await queryClient.invalidateQueries({ queryKey: overviewKeys.all });
        void queryClient.invalidateQueries({ queryKey: transcriptKeys.all });
      } catch (error) {
        if (error instanceof GenerationCancelledError) {
          return;
        }
        const problem = queueProblemOf(error);
        if (isQueueHoldReason(problem)) {
          const held = queueHoldOf(error, problem, new Date());
          holding.current = held;
          savePreferences({ hold: held });
        } else {
          await captureQueueStore.saveQueued({ ...capture, status: "failed", problem });
          reporter.warn({ name: "queuedCaptureFailed", problem });
          if (capture.fromFeed != null) {
            analytics.feeds.entry.failed({ plan: readerPlan, kind: capture.fromFeed.kind, problem });
          }
        }
      } finally {
        void claimApi?.release(capture.videoId, holder).catch(() => undefined);
        await queryClient.invalidateQueries({ queryKey: captureQueueKeys.all });
        setMaking(null);
      }
    },
    [
      overviewStore,
      captureQueueStore,
      makeQueued,
      queryClient,
      refresh,
      reporter,
      savePreferences,
      accountId,
      claimApi,
      holder,
      analytics,
      plan,
    ],
  );

  const resumedVia = useRef<ResumedVia>("reset");
  const resume = useCallback(
    (via: ResumedVia) => {
      if (holding.current === null) {
        return;
      }
      holding.current = null;
      resumedVia.current = via;
      savePreferences({ hold: null });
    },
    [savePreferences],
  );

  // What resumes the month's hold: docs/features/capture-queue.md, "At the month's limit".
  const keyed = `${providersWithKeys(apiKeys).join(",")}|${onlyMyKey}`;
  const lastKeyed = useRef(keyed);
  const lastPlan = useRef(plan);
  useEffect(() => {
    const via = resumeTrigger(keyed !== lastKeyed.current, lastPlan.current !== null && plan !== lastPlan.current);
    lastKeyed.current = keyed;
    lastPlan.current = plan;
    if (via === null) {
      return;
    }
    resumedVia.current = via;
    if (preferences.hold?.reason === "monthSpent") {
      resume(via);
    }
  }, [keyed, plan]);
  // Logged as it begins and ends: docs/features/capture-queue.md, "Waiting at a limit".
  const loggedHold = useRef<QueueHold | null>(null);
  useEffect(() => {
    const previous = loggedHold.current;
    if (previous?.reason === hold?.reason) {
      return;
    }
    loggedHold.current = hold;
    if (previous !== null) {
      reporter.warn({ name: "captureQueueResumed", reason: previous.reason, waiting: waitingCount.current, via: resumedVia.current });
      resumedVia.current = "reset";
    }
    if (hold !== null) {
      resumedVia.current = "reset";
      reporter.warn({
        name: "captureQueueHeld",
        reason: hold.reason,
        waiting: waitingCount.current,
        resumesInSeconds: Math.max(0, Math.ceil((hold.resumesAt - Date.now()) / 1000)),
      });
    }
  }, [hold, reporter]);

  useEffect(() => {
    if (monthHold === null) {
      return;
    }
    const timer = setTimeout(
      () => void queryClient.invalidateQueries({ queryKey: generationKeys.allUsage() }),
      Math.max(0, monthHold.resumesAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [monthHold, queryClient]);

  // When a hold ends: docs/features/capture-queue.md, "Waiting at a limit".
  const persistedHold = preferences.hold;
  useEffect(() => {
    if (persistedHold === null) {
      return;
    }
    const timer = setTimeout(() => resume("reset"), Math.max(0, persistedHold.resumesAt - Date.now()));
    return () => clearTimeout(timer);
  }, [persistedHold, resume]);
  const hadYouTubeFetch = useRef(youTubeFetch !== null);
  useEffect(() => {
    const has = youTubeFetch !== null;
    if (has && !hadYouTubeFetch.current) {
      resume("extension");
    }
    hadYouTubeFetch.current = has;
  }, [youTubeFetch, resume]);

  useEffect(() => {
    if (elsewhere.size === 0) {
      return;
    }
    const soonest = Math.min(...elsewhere.values());
    const timer = setTimeout(() => setElsewhere(stillClaimed), Math.max(soonest - Date.now(), 0));
    return () => clearTimeout(timer);
  }, [elsewhere]);

  const next = paced.ready.find((capture) => !elsewhere.has(capture.videoId)) ?? null;
  // Why nothing is made before the counts: docs/features/capture-queue.md, "At the month's limit".
  const countsKnown = nextQuota?.kind !== "checking";
  const canMake =
    !paused &&
    !needsKey &&
    !accountNeeded &&
    !readerRunActive &&
    making === null &&
    hold === null &&
    countsKnown &&
    queue.isSuccess &&
    followed.isSuccess &&
    feeds.isSuccess;
  useEffect(() => {
    if (canMake && next !== null) {
      void make(next);
    }
  }, [canMake, next, make]);

  // A batch that left problems keeps saying so until dismissed, so only a clean one says done.
  const finished = batch !== null && making === null && paced.ready.length === 0;
  useEffect(() => {
    if (!finished || attention.length > 0) {
      return;
    }
    setNotice({ kind: "done", made: batch.done });
    setBatch(null);
  }, [finished, attention.length, batch]);

  const setPaused = useCallback(
    (pause: boolean) => {
      if (pause && making !== null) {
        cancelled.current = making.capture.videoId;
      }
      updateSettings.mutate({ queuePaused: pause });
    },
    [making, updateSettings],
  );

  const reportRemoved = useCallback(
    (videoIds: readonly VideoId[]) => {
      for (const capture of items) {
        if (capture.fromFeed != null && capture.status === "waiting" && videoIds.includes(capture.videoId)) {
          analytics.feeds.entry.removed({ plan: readerPlan, kind: capture.fromFeed.kind });
        }
      }
    },
    [items, analytics, readerPlan],
  );

  const remove = useCallback(
    (videoId: VideoId) => {
      if (making?.capture.videoId === videoId) {
        cancelled.current = videoId;
      }
      reportRemoved([videoId]);
      void captureQueueStore.removeQueued(videoId).then(refresh);
    },
    [making, captureQueueStore, refresh, reportRemoved],
  );

  // Why a retry keeps its place: docs/features/capture-queue.md, "Needs attention".
  const retry = useCallback(
    (videoId: VideoId) => {
      const capture = items.find((each) => each.videoId === videoId);
      if (capture === undefined) {
        return;
      }
      void captureQueueStore.saveQueued({ ...capture, status: "waiting", problem: null }).then(refresh);
    },
    [items, captureQueueStore, refresh],
  );

  const makeNow = useCallback(
    async (videoIds: readonly VideoId[]) => {
      const chosenAt = new Date().toISOString();
      const chosen = new Set<string>(videoIds);
      for (const capture of items) {
        if (chosen.has(capture.videoId) && capture.status === "waiting") {
          await captureQueueStore.saveQueued({ ...capture, chosenAt });
        }
      }
      refresh();
    },
    [items, captureQueueStore, refresh],
  );

  const removeMany = useCallback(
    async (videoIds: readonly VideoId[]) => {
      if (making !== null && videoIds.includes(making.capture.videoId)) {
        cancelled.current = making.capture.videoId;
      }
      reportRemoved(videoIds);
      for (const videoId of videoIds) {
        await captureQueueStore.removeQueued(videoId);
      }
      refresh();
    },
    [making, captureQueueStore, refresh, reportRemoved],
  );

  const clear = useCallback(async () => {
    const removed = waiting.length;
    if (making !== null) {
      cancelled.current = making.capture.videoId;
    }
    await captureQueueStore.removeWaiting();
    refresh();
    return removed;
  }, [waiting.length, making, captureQueueStore, refresh]);

  const failed = attention.filter((capture) => capture.status === "failed").length;
  const notMaking = (captures: QueuedCapture[]) =>
    making === null ? captures : captures.filter((capture) => capture.videoId !== making.capture.videoId);
  const strip = accountNeeded
    ? null
    : captureQueueStrip({
        making:
          making === null
            ? null
            : {
                title: making.capture.title,
                step: makingStep(making.run, false).step,
                stepProgress: generationRunStatus(making.run).progressFraction,
              },
        waiting: notMaking(waiting).length,
        ready: notMaking(paced.ready).length,
        tomorrow: paced.tomorrow.length,
        forYou: {
          waiting: paced.forYou.length,
          playlists: [...new Set(paced.forYou.map((capture) => queueOriginOf(capture).title))],
        },
        failed,
        skipped: attention.length - failed,
        paused,
        needsKey,
        hold,
        limit,
        viaExtension: youTubeFetch === null,
        batch,
        notice,
        attentionDismissed,
      });

  return useMemo(
    () => ({
      available: playlistApi !== null,
      waiting,
      ready: paced.ready,
      tomorrow: paced.tomorrow,
      forYou: paced.forYou,
      paceOf,
      orderOf,
      madeToday,
      attention,
      making,
      strip,
      paused,
      needsKey,
      hold,
      limit,
      viaExtension: youTubeFetch === null,
      setPaused,
      remove,
      makeNow,
      removeMany,
      retry,
      dismiss: (videoId: VideoId) => void captureQueueStore.removeQueued(videoId).then(refresh),
      clear,
      dismissStrip: () => {
        setAttentionDismissed(true);
        setNotice(null);
        if (waiting.length === 0) {
          setBatch(null);
        }
      },
    }),
    [
      playlistApi,
      waiting,
      paced.ready,
      paced.tomorrow,
      paced.forYou,
      paceOf,
      orderOf,
      madeToday,
      attention,
      making,
      strip,
      preferences,
      needsKey,
      hold,
      limit,
      youTubeFetch,
      setPaused,
      savePreferences,
      remove,
      makeNow,
      removeMany,
      retry,
      captureQueueStore,
      refresh,
      clear,
    ],
  );
};
