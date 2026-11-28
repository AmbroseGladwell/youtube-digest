import type { TranscriptionUsage } from "@overview/domain";
import { useOverviewUsageQuery } from "../newOverview/queries/overviewUsageQuery.js";
import { audioLength } from "../podcasts/util/transcriptionCopy.js";
import {
  DEFAULT_NARRATION_VOICE,
  DEFAULT_PROVIDER,
  DEFAULT_SECTIONS_ENABLED,
  DEFAULT_TIMER_SOUND,
  EMPTY_ABOUT_YOU,
  keptLearnedItems,
  timeSavedSummary,
} from "@overview/domain";
import { useAppBuild } from "../../app/AppBuildContext.js";
import { isSyncRequestError } from "@overview/sync";
import { useShareUsageState } from "../analyticsConsent/useShareUsage.js";
import { shareUsageRowValue } from "../analyticsConsent/util/shareUsageStatus.js";
import { useAppearance } from "../appearance/useAppearance.js";
import { useApiKeys } from "../apiKeys/useApiKeys.js";
import { useSessionQuery } from "../auth/queries/sessionQuery.js";
import { useConnectionsQuery } from "../connections/queries/connectionsQuery.js";
import { CHECKING_ROW_VALUE, connectionsRowValue, UNREACHABLE_ROW_VALUE } from "../connections/util/connectionsRowValue.js";
import { useOverviewsWithStateQuery } from "../overviews/queries/overviewsWithStateQuery.js";
import { readableEntries } from "../overviews/types/LibraryEntry.js";
import { useNarrationApi } from "../player/NarrationApiContext.js";
import { PLAN_LABEL } from "../plus/planLabel.js";
import { usePlan } from "../plus/usePlan.js";
import { useNextQuota } from "../newOverview/useNextQuota.js";
import { planRowCount } from "../newOverview/util/usageLine.js";
import { useSharesQuery } from "../shares/queries/sharesQuery.js";
import { useShareApi } from "../shares/ShareApiContext.js";
import { useSync } from "../sync/SyncContext.js";
import { useKnownApiUrl } from "../sync/useKnownApiUrl.js";
import { useSyncConnection } from "../sync/useSyncConnection.js";
import { useSettingsQuery } from "./queries/settingsQuery.js";
import { useCanLearn } from "./useCanLearn.js";
import { useFollowedFeedsQuery } from "../feeds/queries/followedFeedsQuery.js";
import { useFollowedPlaylistsQuery } from "../playlists/queries/followedPlaylistsQuery.js";
import { followingRowValue } from "../playlists/util/followedPlaylistLines.js";
import type { SettingsSectionId } from "./SettingsSectionId.js";
import {
  aboutRowValue,
  appearanceRowValue,
  planRowValue,
  accountRowValue,
  keysRowValue,
  milestonesRowValue,
  personalisationRowValue,
  sharedLinksRowValue,
  cookingRowValue,
  voiceRowValue,
} from "./util/settingsRowValues.js";

export interface SettingsSectionSummary {
  id: SettingsSectionId;
  title: string;
  value: string;
}

// A section whose panel would have nothing to show is left out, row and route alike.
export const useSettingsSections = (): SettingsSectionSummary[] => {
  const sync = useSync();
  const { connection } = useSyncConnection();
  const narrationApi = useNarrationApi();
  const settings = useSettingsQuery().data;
  const canLearn = useCanLearn();
  const { apiKeys } = useApiKeys();
  const { plan, status: planStatus } = usePlan();
  const nextQuota = useNextQuota();
  const usage = useOverviewUsageQuery();
  const connections = useConnectionsQuery();
  const session = useSessionQuery();
  const sessionEnded = isSyncRequestError(session.error) && session.error.code === "unauthenticated";
  const shareApi = useShareApi();
  const shares = useSharesQuery().data;
  const build = useAppBuild();
  const overviews = useOverviewsWithStateQuery();
  const knownApiUrl = useKnownApiUrl();
  const shareUsage = useShareUsageState();
  const followed = useFollowedPlaylistsQuery();
  const feeds = useFollowedFeedsQuery();
  const appearance = useAppearance();
  const planValue = (): string => {
    if (planStatus === "known") {
      return planRowValue(PLAN_LABEL[plan], planRowCount(nextQuota), transcribingLeftOf(usage.data?.transcription));
    }
    return planStatus === "checking" ? CHECKING_ROW_VALUE : UNREACHABLE_ROW_VALUE;
  };

  return [
    ...(sync.available
      ? [
          {
            id: "account" as const,
            title: "Account & sync",
            value: accountRowValue(sync, connection, new Date()),
          },
        ]
      : []),
    {
      id: "plan",
      title: "Plan",
      value: planValue(),
    },
    ...(sync.connected
      ? [
          {
            id: "usage" as const,
            title: "Usage",
            value: planRowCount(nextQuota) ?? "This month",
          },
        ]
      : []),
    {
      id: "keys",
      title: "API keys",
      value: keysRowValue(apiKeys, settings?.provider ?? DEFAULT_PROVIDER, settings?.modelByProvider ?? {}),
    },
    ...(sync.available
      ? [
          {
            id: "connections" as const,
            title: "Connections",
            value: connectionsRowValue({
              signedIn: sync.connected && !sessionEnded,
              accountUnreachable: session.isError && !sessionEnded,
              count: connections.data?.length,
              countFailed: connections.isError,
            }),
          },
        ]
      : []),
    ...(narrationApi !== null
      ? [
          {
            id: "voice" as const,
            title: "Narration voice",
            value: voiceRowValue(settings?.narrationVoice ?? DEFAULT_NARRATION_VOICE),
          },
        ]
      : []),
    {
      id: "cooking",
      title: "Cooking",
      value: cookingRowValue(settings?.readStepsAloud ?? true, settings?.timerSound ?? DEFAULT_TIMER_SOUND),
    },
    {
      id: "personalisation",
      title: "Personalisation",
      value: personalisationRowValue(settings?.sectionsEnabled ?? DEFAULT_SECTIONS_ENABLED, settings?.aboutYou ?? EMPTY_ABOUT_YOU, {
        canLearn,
        keepLearning: settings?.keepLearning ?? true,
        learnedCount: keptLearnedItems(settings?.learned ?? {}).length,
      }),
    },
    { id: "appearance", title: "Appearance", value: appearanceRowValue(appearance.theme, appearance.accentColour) },
    {
      id: "milestones",
      title: "Milestones",
      value: overviews.isSuccess ? milestonesRowValue(timeSavedSummary(readableEntries(overviews.data)).minutes) : CHECKING_ROW_VALUE,
    },
    ...(knownApiUrl !== null
      ? [
          {
            id: "following" as const,
            title: "Following",
            value: followed.isSuccess && feeds.isSuccess ? followingRowValue(followed.data.length + feeds.data.length) : CHECKING_ROW_VALUE,
          },
        ]
      : []),
    ...(shareApi !== null ? [{ id: "shared" as const, title: "Shared links", value: sharedLinksRowValue(shares?.length ?? 0) }] : []),
    ...(knownApiUrl !== null ? [{ id: "privacy" as const, title: "Privacy", value: shareUsageRowValue(shareUsage) }] : []),
    ...(build !== null ? [{ id: "about" as const, title: "About", value: aboutRowValue(build) }] : []),
  ];
};

const transcribingLeftOf = (transcription: TranscriptionUsage | undefined): string | null =>
  transcription === undefined || transcription.usedSeconds === 0
    ? null
    : audioLength(Math.max(0, transcription.limitSeconds - transcription.usedSeconds));
