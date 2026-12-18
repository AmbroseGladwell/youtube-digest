import { SavedItemPage } from "../../captures/components/SavedItemPage/SavedItemPage.js";
import { useSavedCaptureQuery } from "../../captures/queries/savedCaptureQuery.js";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import {
  KEY_POINTS_SECTION,
  OverviewId,
  SOURCE_STEPS_SECTION,
  SUMMARY_SECTION,
  adjustedText,
  chatSourceKind,
  recipeFrom,
  recipeText,
  sourceName,
  sourceUrl,
  type RecipeUnits,
  type TimeRange,
  formatTimestamp,
  isUnreadableRecordError,
  overviewMetaParts,
  overviewNoteCaptions,
  overviewNoteLines,
  overviewTimeSaved,
  recipeActions as actionsOf,
  citedOverviewPart,
  chatRecordId,
  isWrittenNote,
  sourceKey,
} from "@overview/domain";
import { CITED_PLACE_STATE, citedPlaceFromLocation } from "../util/citedPlaceFromLocation.js";
import { TRANSCRIPT_MOMENT_STATE, transcriptMomentFromLocation } from "../util/transcriptMomentFromLocation.js";
import { ARTICLE_PARAGRAPH_STATE, articleParagraphFromLocation } from "../util/articleParagraphFromLocation.js";
import { CONVERSATION_STATE, conversationFromLocation } from "../util/conversationFromLocation.js";
import { timedNoteSource } from "../util/timedSource.js";
import { useEpisodeEngine } from "../episode/useEpisodeEngine.js";
import { EpisodePlayer } from "../components/EpisodePlayer/EpisodePlayer.js";
import { TikTokMiniBar, TikTokPlayer } from "../components/TikTokPlayer/TikTokPlayer.js";
import { useTikTokEngine, useTikTokSnapshot } from "../tiktok/useTikTokEngine.js";
import { useStageInView } from "../tiktok/useStageInView.js";
import { PlaybackProvider, useSeekPlayback } from "../../../app/PlaybackContext.js";
import { useIsPanel } from "../../../app/LayoutContext.js";
import { useIsPhone } from "../../../util/useIsPhone.js";
import { prefersReducedMotion } from "../../../util/prefersReducedMotion.js";
import { RouteParams, Routes } from "../../../app/Routes.js";
import { StrokeIcon } from "../../../components/shared/StrokeIcon/StrokeIcon.js";
import { oneTimeAccessHost, wasAlreadyMade, wasJustGenerated } from "../../newOverview/justGenerated.js";
import { useStartArticleRun } from "../../newOverview/useStartArticleRun.js";
import { useStartArticleFromUrl } from "../../newOverview/useStartArticleFromUrl.js";
import { useNewOverviewRunController } from "../../newOverview/NewOverviewRunContext.js";
import { SavedLocallyNote } from "../../plus/components/SavedLocallyNote/SavedLocallyNote.js";
import { useSavedLocallyNote } from "../../plus/useSavedLocallyNote.js";
import { useDeleteOverviewMutation } from "../../overviews/mutations/useDeleteOverviewMutation.js";
import { useSetOverviewStateMutation } from "../../overviews/mutations/useSetOverviewStateMutation.js";
import { ErrorState } from "../../../components/shared/ErrorState/ErrorState.js";
import { useOverviewWithStateQuery } from "../../overviews/queries/overviewWithStateQuery.js";
import { useOverviewsWithStateQuery } from "../../overviews/queries/overviewsWithStateQuery.js";
import { libraryViewFromState } from "../../library/util/libraryViewState.js";
import { useLibraryActivity } from "../../library/useLibraryActivity.js";
import { CaptureReasonLine } from "../components/CaptureReasonLine/CaptureReasonLine.js";
import { ChaptersPanel } from "../components/ChaptersPanel/ChaptersPanel.js";
import { DeleteOverviewDialog } from "../components/DeleteOverviewDialog/DeleteOverviewDialog.js";
import { NoteEndActions } from "../components/NoteEndActions/NoteEndActions.js";
import { ReadAlongNote } from "../components/ReadAlongNote/ReadAlongNote.js";
import { ReaderMasthead } from "../components/ReaderMasthead/ReaderMasthead.js";
import { ReaderPlayerBar } from "../components/ReaderPlayerBar/ReaderPlayerBar.js";
import { chatWords } from "../../chats/util/chatWords.js";
import { ArticleChaptersPanel } from "../components/ArticleChaptersPanel/ArticleChaptersPanel.js";
import { ArticleLineLinks } from "../components/ArticleLineLinks/ArticleLineLinks.js";
import { ArticleResources } from "../components/ArticleResources/ArticleResources.js";
import { FollowUpQuestions } from "../components/FollowUpQuestions/FollowUpQuestions.js";
import { ChatPanel } from "../../chats/components/ChatPanel/ChatPanel.js";
import { ChatSheet } from "../../chats/components/ChatSheet/ChatSheet.js";
import { LOWERED_SHOWS_PX, type SheetRest } from "../../chats/util/sheetDrag.js";
import { formatTimeRange } from "../../overviews/util/formatTimeRange.js";
import { NoteAskField } from "../../chats/components/NoteAskField/NoteAskField.js";
import { useChatPanel } from "../../chats/useChatPanel.js";
import { chatOffered } from "../../chats/util/chatOffered.js";
import { citedLineIndex } from "../../chats/util/citedLineIndex.js";
import { bubbleTravel } from "../../chats/util/bubbleTravel.js";
import { ReaderNotice } from "../components/ReaderNotice/ReaderNotice.js";
import { RegenerateArticleDialog } from "../components/RegenerateArticleDialog/RegenerateArticleDialog.js";
import { useShowOnPage } from "../useShowOnPage.js";
import { ReaderTabs } from "../components/ReaderTabs/ReaderTabs.js";
import { CookingMode, type CookingSurface } from "../components/CookingMode/CookingMode.js";
import { RecipeIngredients } from "../components/RecipeIngredients/RecipeIngredients.js";
import { RecipeMethod } from "../components/RecipeMethod/RecipeMethod.js";
import { RecipePageLink } from "../components/RecipePageLink/RecipePageLink.js";
import { RecipePrintSheet } from "../components/RecipePrintSheet/RecipePrintSheet.js";
import { RecipeCookButton } from "../components/RecipeCookButton/RecipeCookButton.js";
import { RecipeParts } from "../components/RecipeParts/RecipeParts.js";
import { useRecipePartsMemory } from "../components/RecipeParts/useRecipePartsMemory.js";
import { useRecipeTabs } from "../components/RecipeParts/useRecipeTabs.js";
import { RecipeTimes } from "../components/RecipeTimes/RecipeTimes.js";
import { readRecipeUnits, writeRecipeUnits } from "../recipeUnitsStorage.js";
import { initialScale, recipeAdjustment, type RecipeScale } from "../util/recipeAdjustment.js";
import { useCookingMode } from "./useCookingMode.js";
import { recipeReadingPart, useRecipeVoice } from "./useRecipeVoice.js";
import { ShareOverviewDialog } from "../../shares/components/ShareOverviewDialog/ShareOverviewDialog.js";
import { useShareOverviewMutation } from "../../shares/mutations/useShareOverviewMutation.js";
import { useStopSharingMutation } from "../../shares/mutations/useStopSharingMutation.js";
import { useOverviewShare } from "../../shares/useOverviewShare.js";
import { UnreadableOverview } from "../components/UnreadableOverview/UnreadableOverview.js";
import { TranscriptPanel } from "../components/TranscriptPanel/TranscriptPanel.js";
import { LineRangeTag, noteLineRange } from "../components/LineRangeTag/LineRangeTag.js";
import { usePlayingStep } from "./usePlayingStep.js";
import { RelatedByTag } from "../components/RelatedByTag/RelatedByTag.js";
import { OnboardingNextSteps } from "../../onboarding/components/OnboardingNextSteps/OnboardingNextSteps.js";
import { readableEntries } from "../../overviews/types/LibraryEntry.js";
import { overviewTags } from "../../overviews/util/overviewTags.js";
import { relatedByTag } from "../util/relatedByTag.js";
import { timedSourceTabs, webPageTabs, type ReaderTab } from "../types/ReaderTab.js";
import { ArticleTextPanel, type ArticleOpenAt } from "../components/ArticleTextPanel/ArticleTextPanel.js";
import { useArticleTextQuery } from "../../transcripts/queries/articleTextQuery.js";
import { overviewNeighbours } from "../util/overviewNeighbours.js";
import { useNotePlayer } from "./useNotePlayer.js";
import { useSavedOnRead } from "./useSavedOnRead.js";
import { usePlayer } from "../../player/PlayerContext.js";
import { playerTrackFor } from "../../player/types/PlayerTrack.js";
import { playerBarView } from "../../player/util/playerBarView.js";
import { useOverviewSyncedQuery } from "../../sync/queries/overviewSyncedQuery.js";
import { useSync } from "../../sync/SyncContext.js";
import { useOverviewInWebApp } from "../../sync/useOverviewInWebApp.js";
import { useSyncConnection } from "../../sync/useSyncConnection.js";
import { isConnected } from "../../sync/types/SyncConnection.js";
import { useAccountNeeded } from "../../accountLibraries/useAccountNeeded.js";
import { useOverviewProjects } from "../../projects/useOverviewProjects.js";
import { useMeasuredHeight } from "../../../util/useMeasuredHeight.js";
import { useAnalytics } from "../../analytics/AnalyticsContext.js";
import { bindOverviewId } from "../../analytics/bindOverviewId.js";
import { OverviewAnalyticsProvider } from "../../analytics/OverviewAnalyticsContext.js";
import { useShouldAnimateNavigation } from "../../../util/viewTransitions.js";
import { useHowToApplySlot } from "./useHowToApplySlot.js";
import { CITED_PART_SELECTOR, CitedOverviewPartContext, type CitedOverviewPart } from "../../chats/CitedOverviewPartContext.js";
import type { OverviewCitationView } from "../../chats/util/overviewCitationView.js";
import type { StrokeIconName } from "../../../components/shared/StrokeIcon/StrokeIcon.js";
import { useSettingsQuery } from "../../settings/queries/settingsQuery.js";
import styles from "./ReaderPage.module.scss";
import { readerPageTestIds } from "./ReaderPageTestIds.js";
import { PageLink } from "../../../components/shared/PageLink/PageLink.js";
import { stickyChromeSizes } from "../../../util/stickyChromeSizes.js";

const madeOn = (savedAt: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(savedAt));

const cookingSurfaceOf = (isPanel: boolean, isPhone: boolean): CookingSurface => {
  if (isPanel) {
    return "panel";
  }
  return isPhone ? "phone" : "web";
};

const projectsWebAppOf = (isPanel: boolean, connected: boolean, apiUrl: string | null): string | null => {
  if (!isPanel) {
    return "here";
  }
  return connected ? apiUrl : null;
};

const tabId = (tab: ReaderTab) => `reader-tab-${tab.toLowerCase()}`;
const panelId = (tab: ReaderTab) => `reader-panel-${tab.toLowerCase()}`;

export const ReaderPage = () => {
  const params = useParams();
  const parsedId = OverviewId.safeParse(params[RouteParams.overviewId]);

  if (!parsedId.success) {
    return <ReaderNotFound />;
  }
  return <ReaderPageForOverview overviewId={parsedId.data} />;
};

const CHAT_OPEN_MS = 320;
const MAX_FRAMES_TO_FIND = 20;

const ReaderPageForOverview = ({ overviewId }: { overviewId: OverviewId }) => {
  const overviewQuery = useOverviewWithStateQuery(overviewId);
  const libraryQuery = useOverviewsWithStateQuery();
  const location = useLocation();
  const steppedView = libraryViewFromState(location.state);
  const activity = useLibraryActivity(steppedView?.view.sort.field === "updated");
  const setOverviewState = useSetOverviewStateMutation();
  const deleteOverview = useDeleteOverviewMutation();
  const navigate = useNavigate();
  const animateNavigation = useShouldAnimateNavigation();
  const [tab, setTab] = useState<ReaderTab>("Overview");
  const [transcriptOpenAtMs, setTranscriptOpenAtMs] = useState<number | null>(null);
  const [articleOpenAt, setArticleOpenAt] = useState<ArticleOpenAt | null>(null);
  const [editingTopics, setEditingTopics] = useState(false);
  const [editingReason, setEditingReason] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [explainingRegenerate, setExplainingRegenerate] = useState(false);
  const [recipeScale, setRecipeScale] = useState<RecipeScale | null>(null);
  const [recipeUnits, setRecipeUnits] = useState<RecipeUnits>(readRecipeUnits);
  const [printingRecipe, setPrintingRecipe] = useState(false);
  const [recipeCopied, setRecipeCopied] = useState(false);
  const tabsHeight = useMeasuredHeight<HTMLElement, HTMLDivElement>(stickyChromeSizes.readerTabs);
  const isPanel = useIsPanel();
  const isPhone = useIsPhone();
  const recipeTabs = useRecipeTabs(isPanel);
  const recipePartsMemory = useRecipePartsMemory(overviewId);

  const [playerDocked, setPlayerDocked] = useState(false);
  const savedLocallyNote = useSavedLocallyNote(wasJustGenerated(location.state));
  const onetimeHost = oneTimeAccessHost(location.state);
  const savedPhase = useSavedOnRead(overviewId, overviewQuery.data?.state.read);
  // Why the chip moves to the note's end: docs/features/time-saved.md, "Every day".
  const [readAtNoteEnd, setReadAtNoteEnd] = useState(false);

  const changeTab = (next: ReaderTab) => {
    setTranscriptOpenAtMs(null);
    setArticleOpenAt(null);
    setTab(next);
  };
  const [transcriptStep, setTranscriptStep] = useState<number | null>(null);
  const openTranscriptAt = (positionMs: number, step: number | null = null) => {
    setTranscriptOpenAtMs(positionMs);
    setTranscriptStep(step);
    setTab("Transcript");
  };

  const editReason = () => {
    changeTab("Overview");
    setEditingReason(true);
  };

  const overview = overviewQuery.data?.overview ?? null;
  const video = useMemo(() => (overview === null ? null : timedNoteSource(overview)), [overview]);
  const webArticle =
    overview?.source.kind === "web" && overview.article !== null ? { source: overview.source, article: overview.article } : null;
  const writtenArticle =
    overview != null && overview.article !== null && isWrittenNote(overview)
      ? { source: overview.source, article: overview.article }
      : null;
  const recipe = overview?.recipe ?? null;
  const recipePage = overview?.source.kind === "web" && recipe !== null ? { source: overview.source, recipe } : null;
  const recipeNote = overview !== null && recipe !== null ? { source: overview.source, recipe } : null;
  const webPage = webArticle?.source ?? recipePage?.source ?? null;
  const articleText = useArticleTextQuery(webPage === null ? null : sourceKey(webPage)).data ?? null;
  const tabsShownFor = () => {
    if (overview !== null && recipe !== null && isWrittenNote(overview)) {
      return webPageTabs(articleText !== null, 0);
    }
    const written = overview !== null && overview.article !== null && isWrittenNote(overview) ? overview.article : null;
    if (written === null) {
      return timedSourceTabs(overview?.chapters?.length ?? null, recipeNote !== null);
    }
    return webPageTabs(articleText !== null, written.chapters.length);
  };
  const tabsShown = tabsShownFor();
  useEffect(() => setRecipeScale(null), [overviewId]);
  const scale = recipeScale ?? (recipe === null ? null : initialScale(recipe));
  const adjustment = useMemo(
    () => (recipe === null || scale === null ? null : recipeAdjustment(recipe, scale, recipeUnits)),
    [recipe, scale, recipeUnits],
  );
  const shownIngredients = useMemo(() => adjustment?.lines.map(adjustedText) ?? [], [adjustment]);
  const sectionsEnabled = useSettingsQuery().data?.sectionsEnabled;
  const stepsOn = sectionsEnabled?.steps ?? true;
  const resourcesOn = sectionsEnabled?.resources ?? true;
  const followUpQuestionsOn = sectionsEnabled?.followUpQuestions ?? true;
  // A recipe is narrated as shown, so adjusted amounts are what is heard.
  const lines = useMemo(
    () =>
      overview
        ? overviewNoteLines(
            overview,
            recipe === null
              ? { steps: stepsOn }
              : { ingredients: shownIngredients, units: recipeUnits, methodAmounts: adjustment?.methodAmounts ?? [] },
          )
        : [],
    [overview, recipe, shownIngredients, recipeUnits, adjustment, stepsOn],
  );
  const playingStep = usePlayingStep(recipe?.steps ?? [], video?.id ?? null);
  const sourceStepLines = useMemo(
    () => lines.flatMap((line, index) => (line.section === SOURCE_STEPS_SECTION && !line.heading ? [{ index, range: line.range }] : [])),
    [lines],
  );
  const playingSourceStep = usePlayingStep(sourceStepLines, video?.id ?? null);
  const seekVideo = useSeekPlayback(video?.id ?? null);
  const methodActions = useMemo(() => (recipe === null ? [] : actionsOf(recipe.steps)), [recipe]);
  const summaryLines = useMemo(
    () => (recipe === null ? lines : lines.filter(({ section }) => section === SUMMARY_SECTION)),
    [lines, recipe],
  );
  const onPage = useShowOnPage(webPage);
  const besideArticle = onPage !== null;
  const startArticleRun = useStartArticleRun();
  const startArticleFromUrl = useStartArticleFromUrl();
  const { start: startRun } = useNewOverviewRunController();
  const captions = useMemo(() => {
    const written = overview ? overviewNoteCaptions(overview) : {};
    return besideArticle && written[KEY_POINTS_SECTION] !== undefined
      ? { ...written, [KEY_POINTS_SECTION]: "Chapter links move the article beside this panel to that place." }
      : written;
  }, [overview, besideArticle]);
  const howToApplySlot = useHowToApplySlot(
    overview,
    lines.some(({ section }) => section === SOURCE_STEPS_SECTION),
  );
  const captureReason = overview?.captureReason ?? null;
  // Where an article is read again from: docs/features/article-panel.md, "Regenerating".
  const regenerateFor = () => {
    if (webPage !== null) {
      return {
        asksFirst: onPage === null && startArticleFromUrl === null,
        onChoose: () => {
          if (onPage !== null) {
            startArticleRun(onPage.beside, { from: "regenerate", overviewId, captureReason, willAsk: true });
          } else if (startArticleFromUrl !== null) {
            startArticleFromUrl(webPage.url, { from: "regenerate", title: webPage.title, overviewId, captureReason });
          } else {
            setExplainingRegenerate(true);
            return;
          }
          void navigate(Routes.home(), { viewTransition: animateNavigation });
        },
      };
    }
    if (video !== null) {
      return {
        asksFirst: false,
        onChoose: () => {
          startRun(video.url, { from: "regenerate", overviewId, captureReason });
          void navigate(Routes.home(), { viewTransition: animateNavigation });
        },
      };
    }
    return null;
  };
  const regenerate = regenerateFor();
  const track = useMemo(() => (overview ? playerTrackFor(overview, lines) : null), [overview, lines]);
  const notePlayer = useNotePlayer(track);
  const player = usePlayer();
  const episode = useEpisodeEngine(overview?.source ?? null);
  const tiktok = useTikTokEngine(overview == null || isWrittenNote(overview) ? null : overview.source);
  const tiktokStatus = useTikTokSnapshot(tiktok).status;
  const tiktokStage = useStageInView();
  useEffect(() => {
    if (!recipeCopied) {
      return;
    }
    const hide = window.setTimeout(() => setRecipeCopied(false), 4000);
    return () => window.clearTimeout(hide);
  }, [recipeCopied]);
  const endPrinting = useCallback(() => setPrintingRecipe(false), []);
  const sync = useSync();
  const synced = useOverviewSyncedQuery(overviewId, sync.connected);
  const webApp = useOverviewInWebApp(overviewId);
  const { connection } = useSyncConnection();
  const accountNeeded = useAccountNeeded();
  const projects = useOverviewProjects(overview, projectsWebAppOf(isPanel, sync.connected, connection.apiUrl));
  const overviewShare = useOverviewShare(overview);
  const shareOverview = useShareOverviewMutation();
  const stopSharing = useStopSharingMutation();
  const analytics = useAnalytics();
  const reader = useMemo(() => bindOverviewId(analytics.reader, overviewId), [analytics, overviewId]);
  const overviewAnalytics = useMemo(() => ({ page: reader, reader }), [reader]);
  const recipeVoice = useRecipeVoice(track, lines, methodActions, recipe?.stepCount ?? 0, notePlayer, reader);
  const cooking = useCookingMode({
    overviewId,
    title: overview?.source.title ?? "",
    steps: recipe?.steps ?? [],
    actions: methodActions,
    recipeVoice,
    snapshot: notePlayer.snapshot,
    analytics: reader,
  });

  const opened = useRef<string | null>(null);
  const loaded = overviewQuery.data ?? null;
  useEffect(() => {
    if (loaded === null || opened.current === overviewId) {
      return;
    }
    opened.current = overviewId;
    reader.page.opened({
      answer: loaded.overview.watchAnyway?.answer ?? "none",
      novelty: loaded.overview.verdict?.novelty ?? "none",
      dubious: loaded.overview.verdict?.dubious ?? false,
      read: loaded.state.read,
      favourite: loaded.state.favourite,
      steps: stepsOn ? (loaded.overview.sourceSteps?.items.length ?? 0) : 0,
    });
  }, [loaded, overviewId, reader, stepsOn]);

  // Docking isn't a read of playing: pausing from the bar must not take the bar away.
  const listen = () => {
    recipeVoice?.release();
    reader.overview.listenPressed({ listening: !playerDocked });
    if (playerDocked) {
      setPlayerDocked(false);
      notePlayer.pause();
      return;
    }
    setPlayerDocked(true);
    if (!notePlayer.playing) {
      notePlayer.play("masthead");
    }
  };

  const { stepLine } = notePlayer;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "[" && event.key !== "]") {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      event.preventDefault();
      reader.page.lineStepped({ direction: event.key === "]" ? "next" : "previous" });
      stepLine(event.key === "]" ? 1 : -1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepLine, reader]);

  const chat = useChatPanel(overviewId, overview === null ? "video" : chatSourceKind(overview));
  const noteMain = useRef<HTMLDivElement | null>(null);
  const chatColumn = useRef<HTMLDivElement | null>(null);
  const [chatLeaving, setChatLeaving] = useState(false);
  const chatWasOpen = useRef(false);
  useEffect(() => {
    const was = chatWasOpen.current;
    chatWasOpen.current = chat.open;
    if (!was || chat.open || prefersReducedMotion()) {
      setChatLeaving(false);
      return;
    }
    setChatLeaving(true);
    const timer = setTimeout(() => setChatLeaving(false), CHAT_OPEN_MS);
    return () => clearTimeout(timer);
  }, [chat.open]);
  useEffect(() => {
    if (!chat.open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "F6" || chatColumn.current === null) {
        return;
      }
      event.preventDefault();
      if (chatColumn.current.contains(document.activeElement)) {
        noteMain.current?.focus();
      } else {
        chat.field.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chat.open, chat.field]);
  const [citedIndex, setCitedIndex] = useState<number | null>(null);
  const [sheetRest, setSheetRest] = useState<SheetRest>("raised");
  const [sheetLine, setSheetLine] = useState<{ text: string; icon: StrokeIconName | null } | null>(null);
  useEffect(() => {
    if (!chat.open) {
      return;
    }
    setSheetRest("raised");
    setSheetLine(null);
  }, [chat.open]);
  const [citedPart, setCitedPart] = useState<CitedOverviewPart | null>(null);
  const [citedSaid, setCitedSaid] = useState("");
  const citedPill = useRef<HTMLButtonElement | null>(null);
  // Closing chat clears the tint; arriving with chat closed doesn't.
  const citedChatOpen = useRef(chat.open);
  useEffect(() => {
    if (chat.open || !citedChatOpen.current) {
      citedChatOpen.current = chat.open;
      return;
    }
    citedChatOpen.current = false;
    setCitedPart(null);
    setCitedSaid("");
  }, [chat.open]);
  const citedFollowed = citedPart?.followed ?? null;
  const citedPartName = citedPart?.part ?? null;
  useEffect(() => {
    if (citedFollowed === null) {
      return;
    }
    let frames = 0;
    let frame = 0;
    const bring = () => {
      const target =
        document.querySelector<HTMLElement>(CITED_PART_SELECTOR) ??
        (frames >= MAX_FRAMES_TO_FIND ? document.querySelector<HTMLElement>(`[data-overview-part="${citedPartName}"]`) : null);
      if (target === null) {
        if (frames < MAX_FRAMES_TO_FIND) {
          frames += 1;
          frame = requestAnimationFrame(bring);
        }
        return;
      }
      target.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      target.focus({ preventScroll: true });
    };
    frame = requestAnimationFrame(bring);
    return () => cancelAnimationFrame(frame);
  }, [citedFollowed, citedPartName]);
  const arrivedAt = overview === null ? null : citedPlaceFromLocation(location.state);
  const arrivalTaken = useRef<string | null>(null);
  useEffect(() => {
    if (overview === null || arrivedAt === null || arrivalTaken.current === location.key) {
      return;
    }
    arrivalTaken.current = location.key;
    const found = citedOverviewPart(overview, arrivedAt);
    // Cleared without navigating, so the router's scroll restoration doesn't jump back to the top.
    const history = window.history.state as { usr?: Record<string, unknown> } | null;
    if (history?.usr !== undefined) {
      window.history.replaceState({ ...history, usr: { ...history.usr, [CITED_PLACE_STATE]: undefined } }, "");
    }
    if (found === null) {
      return;
    }
    const onTab: ReaderTab = found.part === "chapter" ? "Chapters" : "Overview";
    if (tab !== onTab && tabsShown.includes(onTab)) {
      changeTab(onTab);
    }
    setCitedPart({ part: found.part, index: found.index, followed: 1 });
  }, [overview === null, arrivedAt?.part, arrivedAt?.index]);
  const arrivedAtMoment = overview === null ? null : transcriptMomentFromLocation(location.state);
  const momentTaken = useRef<string | null>(null);
  useEffect(() => {
    if (arrivedAtMoment === null || momentTaken.current === location.key) {
      return;
    }
    momentTaken.current = location.key;
    const history = window.history.state as { usr?: Record<string, unknown> } | null;
    if (history?.usr !== undefined) {
      window.history.replaceState({ ...history, usr: { ...history.usr, [TRANSCRIPT_MOMENT_STATE]: undefined } }, "");
    }
    if (tabsShown.includes("Transcript")) {
      openTranscriptAt(arrivedAtMoment);
    }
  }, [arrivedAtMoment]);
  const arrivedAtParagraph = overview === null ? null : articleParagraphFromLocation(location.state);
  const articleShown = tabsShown.includes("Article");
  const paragraphTaken = useRef<string | null>(null);
  useEffect(() => {
    if (arrivedAtParagraph === null || !articleShown || paragraphTaken.current === location.key) {
      return;
    }
    paragraphTaken.current = location.key;
    const history = window.history.state as { usr?: Record<string, unknown> } | null;
    if (history?.usr !== undefined) {
      window.history.replaceState({ ...history, usr: { ...history.usr, [ARTICLE_PARAGRAPH_STATE]: undefined } }, "");
    }
    changeTab("Article");
    setArticleOpenAt({ paragraph: arrivedAtParagraph, followed: 1 });
  }, [arrivedAtParagraph, articleShown]);
  const backToAnswer = () => {
    const pill = citedPill.current;
    setSheetRest("raised");
    setSheetLine(null);
    if (pill !== null && pill.isConnected) {
      requestAnimationFrame(() => pill.focus());
    }
  };
  useEffect(() => {
    if (citedFollowed === null) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const focused = document.activeElement;
      if (event.key !== "Escape" || !(focused instanceof HTMLElement) || focused.closest(CITED_PART_SELECTOR) === null) {
        return;
      }
      if (citedPill.current === null || !citedPill.current.isConnected) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      backToAnswer();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [citedFollowed]);
  const chatAvailable =
    chatOffered({ signedIn: isConnected(connection), sharedUnsaved: false, synced: synced.data === true }) && !chat.noSource;
  const arrivedConversation = conversationFromLocation(location.state);
  useEffect(() => {
    if (arrivedConversation === null || !chatAvailable) {
      return;
    }
    const found = chat.chats.find((each) => each.id === chatRecordId(overviewId, arrivedConversation));
    if (found === undefined) {
      return;
    }
    void navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: { ...(location.state as object), [CONVERSATION_STATE]: undefined },
    });
    chat.arriveAtConversation(found);
  }, [arrivedConversation, chatAvailable, chat.chats.length]);

  if (overviewQuery.isPending) {
    return (
      <div className={styles.state} data-testid={readerPageTestIds.skeleton}>
        <div className={styles.skeletonBar} style={{ width: "40%" }} />
        <div className={styles.skeletonBar} style={{ width: "80%" }} />
        <div className={styles.skeletonBar} style={{ width: "100%" }} />
        <div className={styles.skeletonBar} style={{ width: "100%" }} />
      </div>
    );
  }

  // Why an unreadable record gets no Try again: docs/features/error-state.md, "What is wired".
  if (overviewQuery.isError) {
    if (isUnreadableRecordError(overviewQuery.error)) {
      return <UnreadableOverview record={overviewQuery.error.record} />;
    }
    return (
      <ErrorState
        screen="overviewLoad"
        title="Couldn't load this overview"
        error={overviewQuery.error}
        body="Something went wrong reading it. Nothing has been lost."
        action={{ label: "Try again", onSelect: () => void overviewQuery.refetch() }}
        back
      />
    );
  }

  if (!overviewQuery.data || !overview) {
    const folded = sync.folds.find((fold) => fold.from === overviewId);
    if (folded !== undefined) {
      return <Navigate to={Routes.overview(folded.into)} replace />;
    }
    return <SavedItemOrNotFound id={overviewId} />;
  }

  const { state } = overviewQuery.data;
  const openedFromChapterIndex =
    transcriptOpenAtMs === null || transcriptStep !== null || overview.chapters === null
      ? -1
      : overview.chapters.findIndex((chapter) => chapter.startMs === transcriptOpenAtMs);
  const openedFromChapter = overview.chapters?.[openedFromChapterIndex];
  const openedFrom =
    openedFromChapter === undefined
      ? null
      : {
          number: openedFromChapterIndex + 1,
          title: openedFromChapter.title,
          startMs: openedFromChapter.startMs,
          endMs: openedFromChapter.endMs,
        };
  const toggleFavourite = (from: "masthead" | "playerBar" | "noteEnd") => {
    reader.overview.favouriteSwitched({ favourite: !state.favourite, from });
    setOverviewState.mutate({ overviewId, patch: { favourite: !state.favourite } });
  };
  const toggleRead = (from: "masthead" | "actionsMenu" | "noteEnd") => {
    if (!state.read) {
      setReadAtNoteEnd(from === "noteEnd");
    }
    reader.overview.readSwitched({ read: !state.read, from });
    setOverviewState.mutate({ overviewId, patch: { read: !state.read } });
  };
  const neighbours = overviewNeighbours(libraryQuery.data ?? [], overviewId, steppedView, activity);
  const steppingState = steppedView?.stepOn(overviewId);
  const timeSaved = overviewTimeSaved(overview);
  const savedChip =
    savedPhase !== "hidden" && timeSaved.kind === "counted" && timeSaved.minutes > 0
      ? { minutes: timeSaved.minutes, leaving: savedPhase === "leaving" }
      : null;
  const noteBarView = playerBarView(notePlayer.snapshot, notePlayer.time, { read: state.read });
  const barView =
    recipeVoice?.nowReading == null
      ? noteBarView
      : { ...noteBarView, label: { lead: "Now reading", rest: recipeVoice.nowReading, tone: "ink" as const, pacerTag: false } };
  const recipeActions =
    recipeNote === null || adjustment === null
      ? null
      : {
          onCopy: () => {
            const from = recipeFrom(recipeNote.source);
            void navigator.clipboard
              .writeText(
                recipeText({
                  title: recipeNote.source.title,
                  from,
                  url: sourceUrl(recipeNote.source),
                  recipe: recipeNote.recipe,
                  ingredients: shownIngredients,
                  adjusted: adjustment.copyNote,
                  methodAmounts: adjustment.methodAmounts,
                }),
              )
              .then(() => setRecipeCopied(true));
          },
          onPrint: () => setPrintingRecipe(true),
        };
  const cookable = recipeNote !== null && recipeNote.recipe.steps.length > 0 && recipeVoice !== null;
  const cookFrom = cooking.place;
  const recipeCooking = !cookable
    ? null
    : {
        placeStep: cookFrom === null ? null : (methodActions[cookFrom.action]?.step ?? null),
        reachedStep: cooking.reachedStep,
        onStart: () => cooking.start("heading", 0),
        onCarryOn: () => cooking.start("carryOn", cookFrom?.action ?? 0),
      };
  const methodAction = recipeVoice?.methodAction ?? null;
  const cookFromHere = cookable && methodAction !== null ? () => cooking.start("bar", methodAction) : null;
  const chooseUnits = (units: RecipeUnits) => {
    setRecipeUnits(units);
    writeRecipeUnits(units);
  };
  const confirmDelete = () => {
    reader.deleteDialog.confirmed();
    setConfirmingDelete(false);
    deleteOverview.mutate({ overviewId });
    void navigate(Routes.home(), { replace: true, viewTransition: animateNavigation });
  };

  const chatBeside = chatAvailable && !isPanel && !isPhone;
  const chatSheet = chatAvailable && (isPanel || isPhone);
  // Docked beside the note on web; above the title with chat open, or in the head's place on phone and panel (130h, 130p).
  const tiktokSource = overview.source.kind === "tiktok" ? overview.source : null;
  const tiktokDocked = tiktok !== null && !isPanel && !isPhone && !(chatBeside && (chat.open || chatLeaving));
  const tiktokMiniBar =
    tiktok !== null && !tiktokDocked && !tiktokStage.inView && (tiktokStatus === "playing" || tiktokStatus === "paused");
  const askFrom = (question: string, from: "question" | "typed", element: HTMLElement | null) => {
    if (question === "") {
      return;
    }
    chat.ask(question, from);
    if (chatBeside && element !== null) {
      bubbleTravel(element, question);
    }
  };
  const lowerSheet = (text: string, icon: StrokeIconName | null = null) => {
    setSheetRest("lowered");
    setSheetLine({ text, icon });
  };
  const chatTranscriptAt = (positionMs: number) => {
    openTranscriptAt(positionMs);
    if (chatSheet) {
      lowerSheet(`Reading the transcript from ${formatTimestamp(positionMs)}`);
    }
  };
  const sourceWord = chatWords(chatSourceKind(overview)).noun;
  const chatPage = overview.source.kind === "web" ? { url: overview.source.url, onPage } : null;
  const followCitation = (range: TimeRange) => {
    reader.chat.citationFollowed({ to: "source" });
    setCitedPart(null);
    if (tab !== "Overview") {
      changeTab("Overview");
    }
    setCitedIndex(citedLineIndex(summaryLines, range.startMs));
    if (chatSheet && seekVideo !== null) {
      lowerSheet(`Playing ${formatTimeRange(range.startMs, range.endMs)} from the answer`);
    }
  };

  const followParagraph = (paragraph: number) => {
    reader.chat.citationFollowed({ to: "source" });
    setCitedPart(null);
    setCitedIndex(null);
    changeTab("Article");
    setArticleOpenAt({ paragraph, followed: (articleOpenAt?.followed ?? 0) + 1 });
    if (chatSheet) {
      lowerSheet("Reading the article from the answer");
    }
  };

  const followOverviewPart = (view: Exclude<OverviewCitationView, { kind: "gone" }>, pill: HTMLButtonElement) => {
    const index = view.kind === "item" ? view.index : null;
    reader.chat.citationFollowed({ to: "overview", part: view.part, ...(index === null ? {} : { index }) });
    setCitedIndex(null);
    const onTab: ReaderTab = view.part === "chapter" ? "Chapters" : "Overview";
    if (tab !== onTab && tabsShown.includes(onTab)) {
      changeTab(onTab);
    }
    citedPill.current = pill;
    setCitedPart({ part: view.part, index, followed: (citedPart?.followed ?? 0) + 1 });
    setCitedSaid(`Showing ${view.label} in the overview. Escape returns to the answer.`);
    if (chatSheet) {
      lowerSheet(`Showing ${view.label} from the answer`, "fileText");
    }
  };

  const recipeSection = () => {
    if (recipeNote === null || adjustment === null || scale === null) {
      return null;
    }
    const ingredientsPart = (following: boolean) => (
      <RecipeIngredients
        adjustment={adjustment}
        scale={scale}
        units={recipeUnits}
        columns={!recipeTabs}
        inTab={recipeTabs}
        following={following}
        adjustable={true}
        voice={recipeVoice?.ingredients ?? null}
        said={recipe?.ingredientsSaid ?? null}
        onScaleChange={setRecipeScale}
        onUnitsChange={chooseUnits}
        onReset={() => {
          setRecipeScale(null);
          chooseUnits("asWritten");
        }}
      />
    );
    const methodPart = (following: boolean) => (
      <RecipeMethod
        recipe={recipeNote.recipe}
        actions={methodActions}
        source={recipeNote.source}
        note={adjustment.methodNote}
        voice={recipeVoice?.method ?? null}
        cooking={recipeCooking}
        inTab={recipeTabs}
        following={following}
        usTemperatures={recipeUnits === "us"}
        methodAmounts={adjustment.methodAmounts}
        playingStep={playingStep}
        renderMoment={(step) => {
          const range = recipeNote.recipe.steps[step]?.range;
          return (
            video !== null &&
            range !== undefined && (
              <LineRangeTag
                kind="recipeStep"
                about={recipeNote.recipe.steps[step]!.text}
                step={step + 1}
                playing={playingStep === step}
                range={range}
                video={video}
                active={false}
                asSheet={isPhone && !isPanel}
                canReadTranscript={true}
                onOpenTranscriptAt={(positionMs) => openTranscriptAt(positionMs, step + 1)}
              />
            )
          );
        }}
      />
    );
    return recipeTabs ? (
      <RecipeParts
        key={`recipe-parts-${overviewId}`}
        memory={recipePartsMemory}
        underTabs={tabsShown.length > 1}
        ingredientCount={adjustment.lines.length}
        stepCount={recipeNote.recipe.steps.length === 0 ? 0 : recipeNote.recipe.stepCount}
        reading={recipeReadingPart(recipeVoice)}
        reachedStep={cooking.reachedStep}
        cook={
          recipeCooking !== null && (
            <RecipeCookButton
              placeStep={recipeCooking.placeStep}
              wide={true}
              onStart={() => cooking.start("summary", 0)}
              onCarryOn={recipeCooking.onCarryOn}
            />
          )
        }
        ingredients={ingredientsPart}
        method={methodPart}
        onSwitched={(part) => reader.recipeParts.switched({ part })}
        onFollowResumed={() => reader.readAlong.followResumed()}
      />
    ) : (
      <>
        {ingredientsPart(true)}
        {methodPart(true)}
      </>
    );
  };

  const withPlaybackAndCitedPart = (page: ReactNode) => {
    const cited = <CitedOverviewPartContext.Provider value={citedPart}>{page}</CitedOverviewPartContext.Provider>;
    const playback = episode?.playback ?? tiktok?.playback ?? null;
    return playback === null ? cited : <PlaybackProvider value={playback}>{cited}</PlaybackProvider>;
  };

  return withPlaybackAndCitedPart(
    <OverviewAnalyticsProvider value={overviewAnalytics}>
      <div
        className={`${styles.layout} ${chatBeside && chat.open ? styles.layoutWithChat : ""} ${tiktokDocked ? styles.layoutWithDock : ""}`}
        style={chatSheet && chat.open ? ({ "--chat-sheet-clearance": `${LOWERED_SHOWS_PX}px` } as CSSProperties) : undefined}
      >
        <article
          className={`${styles.root} ${isPanel ? styles.panelRoot : ""}`}
          ref={tabsHeight.host}
          data-masthead-lets-go
          data-testid={readerPageTestIds.root}
        >
          <ReaderMasthead
            overview={overview}
            metaParts={overviewMetaParts(overview)}
            savedChip={readAtNoteEnd ? null : savedChip}
            read={state.read}
            favourite={state.favourite}
            playing={notePlayer.playing}
            editingTopics={editingTopics}
            compact={isPanel}
            webApp={webApp}
            listening={playerDocked}
            onToggleRead={toggleRead}
            onToggleFavourite={() => toggleFavourite("masthead")}
            onTogglePlaying={() => {
              reader.overview.listenPressed({ listening: !notePlayer.playing });
              recipeVoice?.release();
              notePlayer.main("masthead");
            }}
            onListen={listen}
            onEditingTopicsChange={setEditingTopics}
            onEditReason={editReason}
            onShare={
              overviewShare.available
                ? () => {
                    overviewShare.refresh();
                    setSharing(true);
                  }
                : null
            }
            regenerate={regenerate}
            recipeActions={recipeActions}
            onDelete={() => setConfirmingDelete(true)}
            onChat={chatAvailable ? chat.openLatest : null}
            projects={accountNeeded ? null : projects}
            headMedia={
              tiktok !== null && tiktokSource !== null && !tiktokDocked ? (
                <div className={styles.tiktokStage}>
                  <TikTokPlayer
                    engine={tiktok}
                    source={tiktokSource}
                    place={isPanel || isPhone ? "head" : "stage"}
                    ref={tiktokStage.stageRef}
                  />
                </div>
              ) : undefined
            }
          />

          {tiktokMiniBar && tiktokSource !== null && (
            <div className={styles.tiktokMini}>
              <TikTokMiniBar engine={tiktok!} source={tiktokSource} onBack={tiktokStage.scrollTo} />
            </div>
          )}

          {episode !== null && overview.source.kind === "podcast" && (
            <div className={styles.episode}>
              <EpisodePlayer engine={episode} source={overview.source} />
            </div>
          )}

          {wasAlreadyMade(location.state) && <ReaderNotice>You made an overview of this on {madeOn(overview.savedAt)}.</ReaderNotice>}

          {savedLocallyNote.shown && <SavedLocallyNote onDismiss={savedLocallyNote.dismiss} />}

          {recipeCopied && recipeNote !== null && (
            <ReaderNotice>
              <span role="status">
                Recipe copied, with a link to {recipeNote.source.kind === "youtube" ? "the video" : sourceName(recipeNote.source)}
              </span>
            </ReaderNotice>
          )}

          {tabsShown.length > 1 && (
            <ReaderTabs active={tab} tabId={tabId} panelId={panelId} onChange={changeTab} tabs={tabsShown} ref={tabsHeight.measured} />
          )}

          <div
            key={tab}
            ref={noteMain}
            tabIndex={-1}
            className={`${styles.main} ${styles.panel}`}
            role="tabpanel"
            id={panelId(tab)}
            aria-labelledby={tabId(tab)}
          >
            {tab === "Overview" && (
              <div className={styles.note} data-testid={readerPageTestIds.overviewPanel}>
                {recipeNote !== null && <RecipeTimes recipe={recipeNote.recipe} source={recipeNote.source} />}
                <CaptureReasonLine overview={overview} editing={editingReason} compact={isPanel} onEditingChange={setEditingReason} />
                {recipeCooking !== null && !recipeTabs && (
                  <RecipeCookButton
                    placeStep={recipeCooking.placeStep}
                    onStart={() => cooking.start("summary", 0)}
                    onCarryOn={recipeCooking.onCarryOn}
                  />
                )}
                <ReadAlongNote
                  key={overviewId}
                  lines={summaryLines}
                  captions={captions}
                  sectionSlot={howToApplySlot}
                  activeIndex={notePlayer.activeIndex}
                  speaking={notePlayer.playing}
                  onSelectLine={notePlayer.selectLine}
                  citedIndex={citedIndex}
                  playingIndex={playingSourceStep === null ? null : (sourceStepLines[playingSourceStep]?.index ?? null)}
                  renderRange={(line, range, active) => {
                    const step = noteLineRange(line, lines);
                    const playing = step.step !== undefined && playingSourceStep === step.step - 1;
                    return (
                      video !== null && (
                        <LineRangeTag
                          {...step}
                          playing={playing}
                          range={range}
                          video={video}
                          active={active}
                          asSheet={isPhone && !isPanel}
                          canReadTranscript={true}
                          onOpenTranscriptAt={openTranscriptAt}
                          direct={episode !== null || tiktok !== null}
                        />
                      )
                    );
                  }}
                  renderLineEnd={(line) =>
                    webArticle !== null ? (
                      <ArticleLineLinks line={line} {...webArticle} onPage={onPage} />
                    ) : (
                      recipeNote !== null &&
                      line.section === SUMMARY_SECTION &&
                      !line.heading && <RecipePageLink source={recipeNote.source} onPage={onPage} />
                    )
                  }
                />
                {webArticle !== null && resourcesOn && (
                  <ArticleResources key={`resources-${overviewId}`} {...webArticle} onPage={onPage} compact={isPanel || isPhone} />
                )}
                {recipeSection()}
                <NoteEndActions
                  read={state.read}
                  favourite={state.favourite}
                  savedChip={readAtNoteEnd ? savedChip : null}
                  onToggleRead={() => toggleRead("noteEnd")}
                  onToggleFavourite={() => toggleFavourite("noteEnd")}
                />
                {followUpQuestionsOn && (overview.followUpQuestions?.length ?? 0) > 0 && (
                  <FollowUpQuestions
                    key={`follow-ups-${overviewId}`}
                    overview={overview}
                    questions={overview.followUpQuestions ?? []}
                    asked={state.asked}
                    onAsked={(asked) => setOverviewState.mutate({ overviewId, patch: { asked } })}
                    compact={isPanel || isPhone}
                    analytics={reader.followUps}
                    onAskHere={chatAvailable ? (question, from) => askFrom(question, "question", from) : undefined}
                    answeredHereOf={chatAvailable ? chat.answeredHere : undefined}
                  />
                )}
                {chatAvailable && (
                  <NoteAskField
                    sourceWord={sourceWord}
                    chatOpen={chat.open}
                    conversations={chat.chats.length}
                    onAsk={(question, from) => askFrom(question, "typed", from)}
                    onOpenConversations={chat.openList}
                  />
                )}
                {onetimeHost !== null && (
                  <ReaderNotice>Read with one-time access. The Create button on {onetimeHost} will ask Chrome once.</ReaderNotice>
                )}
                <OnboardingNextSteps overviewId={overview.id} />
                <RelatedByTag
                  tags={overviewTags(overviewQuery.data)}
                  related={relatedByTag(overviewQuery.data, readableEntries(libraryQuery.data ?? []))}
                  tagsLink={!isPanel}
                  onTagFollowed={() => reader.relatedByTag.tagFollowed()}
                  onOverviewOpened={(sharedTags) => reader.relatedByTag.overviewOpened({ sharedTags })}
                  onMoreShown={(shown) => reader.relatedByTag.moreShown({ shown })}
                />
              </div>
            )}
            {tab === "Transcript" && video !== null && (
              <TranscriptPanel
                key={video.id}
                video={video}
                openAtMs={transcriptOpenAtMs}
                openedFrom={openedFrom}
                openedFromStep={transcriptStep}
                onBackToChapters={() => changeTab("Chapters")}
              />
            )}
            {tab === "Chapters" && video !== null && (
              <ChaptersPanel chapters={overview.chapters} video={video} onOpenTranscriptAt={openTranscriptAt} steps={recipe?.steps ?? []} />
            )}
            {tab === "Chapters" && writtenArticle !== null && (
              <ArticleChaptersPanel {...writtenArticle} onPage={webArticle === null ? null : onPage} />
            )}
            {tab === "Article" && webPage !== null && articleText !== null && (
              <ArticleTextPanel source={webPage} text={articleText} openAt={articleOpenAt} />
            )}
          </div>

          {/* At the foot, not on the bar: the next note is a thing to want once this one is read. */}
          {!isPanel && neighbours.position !== null && (
            <nav className={styles.foot} aria-label="Neighbouring overviews">
              {neighbours.previousId ? (
                <PageLink
                  className={styles.stepLink}
                  to={Routes.overview(neighbours.previousId)}
                  state={steppingState}
                  onClick={() => reader.page.neighbourFollowed({ direction: "previous" })}
                  data-testid={readerPageTestIds.previousLink}
                >
                  <StrokeIcon name="arrowLeft" />
                  Previous
                </PageLink>
              ) : (
                <span />
              )}
              <span className={styles.position} data-testid={readerPageTestIds.position}>
                {neighbours.position} of {neighbours.total}
              </span>
              {neighbours.nextId ? (
                <PageLink
                  className={styles.stepLink}
                  to={Routes.overview(neighbours.nextId)}
                  state={steppingState}
                  onClick={() => reader.page.neighbourFollowed({ direction: "next" })}
                  data-testid={readerPageTestIds.nextLink}
                >
                  Next
                  <StrokeIcon name="arrowRight" />
                </PageLink>
              ) : (
                <span />
              )}
            </nav>
          )}

          {!accountNeeded && projects.dialogs}

          <DeleteOverviewDialog
            open={confirmingDelete}
            title={overview.source.title}
            onDelete={confirmDelete}
            onClose={() => {
              reader.deleteDialog.cancelled();
              setConfirmingDelete(false);
            }}
          />

          {webPage !== null && (
            <RegenerateArticleDialog open={explainingRegenerate} url={webPage.url} onClose={() => setExplainingRegenerate(false)} />
          )}

          {printingRecipe && recipeNote !== null && (
            <RecipePrintSheet
              source={recipeNote.source}
              from={recipeFrom(recipeNote.source)}
              recipe={recipeNote.recipe}
              lines={adjustment?.lines ?? []}
              methodAmounts={adjustment?.methodAmounts ?? []}
              adjusted={adjustment?.copyNote ?? null}
              onDone={endPrinting}
            />
          )}

          {cookable && adjustment !== null && scale !== null && (
            <CookingMode
              mode={cooking}
              title={recipeNote.source.title}
              from={sourceName(recipeNote.source)}
              steps={recipeNote.recipe.steps}
              actions={methodActions}
              actionNote={adjustment.actionNote}
              surface={cookingSurfaceOf(isPanel, isPhone)}
              usTemperatures={recipeUnits === "us"}
              methodAmounts={adjustment.methodAmounts}
              videoId={video?.id ?? null}
              seekVideo={seekVideo}
              ingredients={
                <>
                  {adjustment.cookingNote !== null && <p className={styles.cookingAdjusted}>{adjustment.cookingNote}</p>}
                  <RecipeIngredients
                    adjustment={adjustment}
                    scale={scale}
                    units={recipeUnits}
                    columns={false}
                    adjustable={false}
                    voice={null}
                    said={recipe?.ingredientsSaid ?? null}
                    onScaleChange={setRecipeScale}
                    onUnitsChange={chooseUnits}
                    onReset={() => undefined}
                  />
                </>
              }
            />
          )}

          <ShareOverviewDialog
            open={sharing}
            share={overviewShare.share}
            edited={overviewShare.edited}
            audioMissing={overviewShare.audioMissing}
            signedIn={sync.connected}
            busy={shareOverview.isPending || stopSharing.isPending}
            failed={shareOverview.isError || stopSharing.isError}
            onCreate={() => shareOverview.mutate({ overview })}
            onStop={() => {
              if (overviewShare.share !== null) {
                stopSharing.mutate({ token: overviewShare.share.token });
              }
            }}
            onSignIn={() => void navigate(Routes.signIn(), { viewTransition: animateNavigation })}
            onClose={() => setSharing(false)}
          />

          {(!isPanel || playerDocked) && (
            <ReaderPlayerBar
              view={barView}
              status={notePlayer.snapshot.status}
              time={notePlayer.time}
              lines={lines}
              lineStarts={notePlayer.snapshot.timings.lineStarts}
              durationSeconds={notePlayer.snapshot.timings.durationSeconds}
              favourite={isPanel ? { on: state.favourite, onToggle: () => toggleFavourite("playerBar") } : null}
              canSignIn={sync.available}
              onMain={() => {
                recipeVoice?.release();
                notePlayer.main("playerBar");
              }}
              onSkip={(delta) => player.skip(delta)}
              onSeek={(seconds) => player.seek(seconds)}
              onCycleRate={() => player.cycleRate()}
              onAction={(action) => {
                if (action === "markRead") {
                  setReadAtNoteEnd(false);
                  reader.overview.readSwitched({ read: true, from: "playerBar" });
                  setOverviewState.mutate({ overviewId, patch: { read: true } });
                } else if (action === "tryAgain") {
                  notePlayer.play("playerBar");
                } else {
                  player.readAlong();
                }
              }}
              onReRecord={() => player.reRecord()}
              onCookFromHere={cookFromHere}
              onBack={() => player.backFromHold()}
            />
          )}
        </article>
        {tiktokDocked && tiktokSource !== null && (
          <aside className={styles.dockColumn} aria-label="The TikTok">
            <TikTokPlayer engine={tiktok!} source={tiktokSource} place="dock" />
          </aside>
        )}
        {chatBeside && (chat.open || chatLeaving) && (
          <div ref={chatColumn} className={`${styles.chatColumn} ${chat.open ? "" : styles.chatColumnLeaving}`}>
            <ChatPanel
              ref={chat.field}
              panel={chat}
              overview={overview}
              video={video}
              page={chatPage}
              compact={false}
              onCitationFollowed={followCitation}
              onOverviewPartFollowed={followOverviewPart}
              onOpenTranscriptAt={chatTranscriptAt}
              articleText={articleText}
              onOpenArticleAt={followParagraph}
            />
          </div>
        )}
        {chatSheet && (
          <ChatSheet
            open={chat.open}
            rest={sheetRest}
            label={`Ask about this ${sourceWord}`}
            loweredTitle={chat.title}
            loweredLine={sheetLine?.text ?? `About ${overview.source.title}`}
            loweredIcon={sheetLine?.icon ?? null}
            playing={sheetLine !== null}
            underMasthead={isPanel}
            onRestChange={(rest) => {
              if (rest === "raised" && sheetLine?.icon === "fileText") {
                backToAnswer();
              }
              setSheetRest(rest);
              if (rest === "raised") {
                setSheetLine(null);
              }
            }}
          >
            <ChatPanel
              ref={chat.field}
              panel={chat}
              overview={overview}
              video={video}
              page={chatPage}
              compact={true}
              onCitationFollowed={followCitation}
              onOverviewPartFollowed={followOverviewPart}
              onOpenTranscriptAt={chatTranscriptAt}
              articleText={articleText}
              onOpenArticleAt={followParagraph}
            />
          </ChatSheet>
        )}
        <p className={styles.citedSaid} role="status" data-testid={readerPageTestIds.citedSaid}>
          {citedSaid}
        </p>
      </div>
    </OverviewAnalyticsProvider>,
  );
};

const SavedItemOrNotFound = ({ id }: { id: string }) => {
  const saved = useSavedCaptureQuery(id);
  if (saved.isPending) {
    return null;
  }
  return saved.data ? <SavedItemPage capture={saved.data} /> : <ReaderNotFound />;
};

const ReaderNotFound = () => {
  return (
    <div className={styles.state}>
      <p className={styles.error} data-testid={readerPageTestIds.notFound}>
        That overview isn't in your library.
      </p>
      <PageLink to={Routes.home()}>← All overviews</PageLink>
    </div>
  );
};
