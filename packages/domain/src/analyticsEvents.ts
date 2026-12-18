import { z } from "zod";
import { AccentColour, HeadImageSize, ThemeMode } from "./Appearance.js";
import { OverviewId, ProjectId, TopicId } from "./Brands.js";
import { MilestoneId, MilestoneLineControl } from "./Milestone.js";
import { ModelId } from "./ModelId.js";
import { HiddenRecipe } from "./ExtractedArticle.js";
import { NoteKind } from "./NoteKind.js";
import { WordSource } from "./WordSource.js";
import { Plan } from "./Plan.js";
import { PlanPromptOutcome, PlanPromptVariant } from "./PlanPromptVariant.js";
import { Provider } from "./Provider.js";
import { AuthIntent } from "./AuthIntent.js";
import { EmailChangeRevertRefusal } from "./EmailChangeReverted.js";
import { NarrationVoice } from "./NarrationVoice.js";
import { TimerSound } from "./TimerSound.js";
import { MAX_DUBIOUS_CLAIMS, Novelty } from "./Verdict.js";
import { WatchAnswer } from "./WatchAnyway.js";
import { QueuedCaptureProblem } from "./QueuedCapture.js";
import { CaptureSurface, CaptureWait, KeptLinkKind } from "./Capture.js";
import { PlaylistOrder } from "./PlaylistOrder.js";
import { PlaylistPace } from "./PlaylistPace.js";
import { FeedKind, FeedReadFailure } from "./FeedSnapshot.js";
import { FeedOrder } from "./FollowedFeed.js";
import { SectionsEnabled } from "./Settings.js";
import { ChosenAssistant, FollowUpAssistant } from "./FollowUpAssistant.js";
import { OnboardingStep } from "./OnboardingStep.js";
import { FeedbackKind } from "./FeedbackKind.js";
import { ChatAnswerSources } from "./ChatQuestionRequest.js";

// What onboarding's link turned out to be, on every event after Start (327s).
const OnboardingKind = z.enum(["video", "article", "recipe", "podcast"]);
const AboutYouAskKind = z.enum(["video", "article", "podcast"]);
export const AboutYouSkip = z.enum(["skip", "close", "escape", "scrim", "drag"]);
export type AboutYouSkip = z.infer<typeof AboutYouSkip>;
import { OVERVIEW_PARTS } from "./overviewParts.js";

// docs/architecture/analytics.md, "What an event may carry" and "Adding a property".
export const ANALYTICS_IDS = [OverviewId, TopicId, ProjectId, ModelId] as const;
type AnalyticsValue = z.ZodEnum | z.ZodBoolean | z.ZodNumber | (typeof ANALYTICS_IDS)[number];
export type AnalyticsProp = AnalyticsValue | z.ZodOptional<AnalyticsValue>;
export type AnalyticsProps = Record<string, AnalyticsProp>;

export interface AnalyticsEventDefinition<P extends AnalyticsProps = AnalyticsProps> {
  description: string;
  props: P;
}

export type AnalyticsCatalogueShape = Record<string, Record<string, Record<string, AnalyticsEventDefinition>>>;

// On the card, at Create's question, as a retry, or for free (OV-305).
export const TranscribeChoice = z.enum(["chosen", "asked", "retried", "free"]);
export type TranscribeChoice = z.infer<typeof TranscribeChoice>;
// Why a transcription made no words: the server's reasons, a feed with no audio, or a refusal.
const TranscriptionStop = z.enum([
  "no-transcriber",
  "too-long",
  "audio-unreachable",
  "audio-unreadable",
  "no-speech",
  "failed",
  "no-audio",
  "not-enough",
]);

// Why a typed code or a change was turned away, as the page said it.
const CodeRefusal = z.enum(["wrong", "expired", "limited"]);
const EmailChangeRefusal = z.enum(["sameAddress", "wrong", "expired", "taken", "limited"]);
const DeleteAccountRefusal = z.enum(["notVerified", "limited", "failed"]);
// docs/features/library-row-images.md: below 30rem, to 48rem, and up.
export const LibraryRowLayout = z.enum(["banner", "narrowRow", "row"]);
export type LibraryRowLayout = z.infer<typeof LibraryRowLayout>;

// docs/features/followed-feeds.md, "Following from a link".
const FeedFollowEntryPoint = z.enum(["dialog", "home", "settings"]);
const FeedFollowRefusal = z.enum([...FeedReadFailure.options, "gone", "atTheLimit", "lookupFailed"]);

const event = <P extends AnalyticsProps = {}>(description: string, props?: P): AnalyticsEventDefinition<NoInfer<P>> => ({
  description,
  props: props ?? ({} as P),
});

type ScreenEvents = Record<string, Record<string, AnalyticsEventDefinition>>;

type WithOverviewId<Screens extends ScreenEvents> = {
  [Screen in keyof Screens]: {
    [Action in keyof Screens[Screen]]: Screens[Screen][Action] extends AnalyticsEventDefinition<infer P>
      ? AnalyticsEventDefinition<P & { overviewId: typeof OverviewId }>
      : never;
  };
};

const withOverviewId = <Screens extends ScreenEvents>(screens: Screens): WithOverviewId<Screens> =>
  Object.fromEntries(
    Object.entries(screens).map(([screen, events]) => [
      screen,
      Object.fromEntries(
        Object.entries(events).map(([action, { description, props }]) => [
          action,
          { description, props: { ...props, overviewId: OverviewId } },
        ]),
      ),
    ]),
  ) as WithOverviewId<Screens>;

export const ReaderTabChoice = z.enum(["overview", "transcript", "article", "chapters"]);
export type ReaderTabChoice = z.infer<typeof ReaderTabChoice>;
const Direction = z.enum(["previous", "next"]);
const SkipDirection = z.enum(["back", "forward"]);
const FollowUpHandOffKind = z.enum(["prefill", "copyThenOpen"]);
const FollowUpAssistantChosenFrom = z.enum(["firstTap", "change"]);
// Where a question about the overview was asked from: one of its questions to ask next, or typed.
const ChatAskedFrom = z.enum(["question", "typed"]);
const ChatOpenedFrom = z.enum(["question", "typed", "menu", "conversationsLink", "receipt", "askDrawer"]);
// A video, an episode, an article or a recipe page: what a chat is about (OV-320).
const ChatAbout = z.enum(["video", "episode", "article", "post", "recipe"]);
const ChatCitationTarget = z.enum(["source", "overview", "conversation", "deletedConversation", "otherOverview", "web"]);
const AskScope = z.enum(["library", "project"]);
const ReadAloudScope = z.enum(["overview", "library", "project"]);
const ManageTopicsFrom = z.enum(["sidebar", "filterMenu", "topicPage"]);
const READ_ALOUD_PROPS = { plan: Plan, voice: NarrationVoice, scope: ReadAloudScope, sentences: z.number().int().nonnegative() };
// OV-376: what the chat meter showed: the quiet line, the warning, the month spent, or too little left for a library question.
const ChatMeterState = z.enum(["half", "warning", "month", "library"]);
// What a conversation in the Ask drawer is over: the drawer lists overviews' too (OV-363).
const AskDrawerScope = z.enum([...AskScope.options, "overview"]);
const ChatWait = z.enum(["month", "libraryMonth", "day", "everyone", "conversationFull"]);
// A question on the Ask page the server wrote for the reader (OV-350), or one of the template starters.
const AskQuestionKind = z.enum(["custom", "template"]);
const AskQuestionRemoval = z.enum(["notUseful", "hidden"]);
// A moment in the video is reached by moving the player beside the panel, or by a link out to YouTube.
const VideoReach = z.enum(["skip", "youtube"]);
const RangeReach = z.enum([...VideoReach.options, "transcript"]);
const PlayerMainButton = z.enum(["play", "pause", "cancel", "starting", "buffering", "replay"]);
// Tells a first listen from a resume; playerBarView.test.ts keeps it in step with PlayerStatus.
export const PlayerState = z.enum(["ready", "preparing", "playing", "paused", "buffering", "ended", "failed", "busy"]);
export type PlayerState = z.infer<typeof PlayerState>;
// Where a listen was started from, for the wait that press led to.
export const PlaybackFrom = z.enum([
  "playerBar",
  "masthead",
  "miniPlayer",
  "libraryRow",
  "mediaSession",
  "cooking",
  "readAloud",
  "chatAnswer",
]);
export type PlaybackFrom = z.infer<typeof PlaybackFrom>;
// app-core's PlayerSource, which PlayerEngine keeps this in step with.
export const PlaybackSource = z.enum(["audio", "pacer"]);
export type PlaybackSource = z.infer<typeof PlaybackSource>;
// A wait longer than this is a render that was given up on, not a wait anyone sat through.
export const MAX_FIRST_SOUND_WAIT_MS = 600_000;
// The note's end, the mini-player's ×, another note, the page closed or hidden while paused.
export const ListenEnd = z.enum(["finished", "stopped", "switchedNote", "left", "signedOut"]);
export type ListenEnd = z.infer<typeof ListenEnd>;
export const SelectionAction = z.enum([
  "addToProject",
  "addToTopic",
  "markRead",
  "markUnread",
  "favourite",
  "unfavourite",
  "removeFromProject",
  "delete",
]);
export type SelectionAction = z.infer<typeof SelectionAction>;
const PlayerBarAction = z.enum(["tryAgain", "readAlongInstead", "readAlong", "readAlongMeanwhile", "markRead", "signIn"]);
const OverviewControl = z.enum(["masthead", "actionsMenu", "playerBar", "noteEnd"]);
const BackSource = z.enum(["head", "bar"]);
// What the panel's "on this tab" line offers for the thing the tab has moved on to.
const TabOffer = z.enum(["make", "read"]);
// The rail or its sheet, an applied chip's ×, Show all, Reset, or the caught-up list's way out.
const FilterControl = z.enum(["panel", "appliedChip", "filterChip", "clearAll", "reset", "caughtUp"]);
export const CaptureEntry = z.enum(["dialog", "home", "panel", "pageMenu", "injectedButton", "sharedPage", "regenerate", "onboarding"]);
export type CaptureEntry = z.infer<typeof CaptureEntry>;
// The reader's own, ours signed in, or ours through a signed-out device's trial.
export const GenerationKey = z.enum(["own", "ours", "trial"]);
export type GenerationKey = z.infer<typeof GenerationKey>;

export const CaptureTranscriptSource = z.enum([
  "stored",
  "shared-cache",
  "extension",
  "service",
  "article",
  "podcast",
  "tiktok-tab",
  "tiktok-vendor",
  "tiktok-transcribed",
  "social-vendor",
  "social-transcribed",
]);
export type CaptureTranscriptSource = z.infer<typeof CaptureTranscriptSource>;
// Left out for an episode, which every transcription was before TikToks.
export const TranscribedSource = z.enum(["podcast", "tiktok", "instagram", "facebook"]);
export type TranscribedSource = z.infer<typeof TranscribedSource>;

export const ArticleTextMissing = z.enum(["unreadable", "notSaved"]);
export type ArticleTextMissing = z.infer<typeof ArticleTextMissing>;
// A transcript failure by its TranscriptFetchFailure name, or what went wrong past it.
export const CaptureFailure = z.enum([
  "no-captions",
  "video-unavailable",
  "access-restricted",
  "source-blocked",
  "rate-limited",
  "source-unavailable",
  "malformed-response",
  "source-unsupported",
  "budget-exhausted",
  "daily-cap",
  "noTranscriptSource",
  "article-declined",
  "article-paywalled",
  "article-not-readable",
  "article-not-loaded",
  "article-no-access",
  "article-blocked",
  "article-not-found",
  "article-no-answer",
  "article-unfinished",
  "model-refused",
  "no-speech",
  "generation",
  "unknown",
]);
export type CaptureFailure = z.infer<typeof CaptureFailure>;
const RunState = z.enum(["running", "ready", "failed"]);
// docs/features/playlists.md, "Pasting a link".
const PlaylistRefusal = z.enum(["private", "gone", "watchLater", "liked", "mix", "lookupFailed", "unavailable"]);
// Where a playlist was pasted: a paste field that also takes videos, or Settings.
const PlaylistEntryPoint = z.enum(["dialog", "home", "settings"]);
const QueueControl = z.enum(["strip", "page"]);
// docs/architecture/tiers.md, "At the limit".
export const LimitQuota = z.enum(["ours", "own", "both"]);
export type LimitQuota = z.infer<typeof LimitQuota>;
export const LimitWay = z.enum(["addKey", "seePlans"]);
const GenerateSurface = z.enum(["dialog", "home", "panel"]);
// Named because its title is copy (docs/features/error-state.md).
export const ErrorScreen = z.enum([
  "routeError",
  "outOfDateTab",
  "libraryLocked",
  "libraryUnopenable",
  "notFound",
  "overviewLoad",
  "unreadableOverview",
  "libraryLoad",
  "topicsLoad",
  "accountsUnavailable",
  "extensionSessionEnded",
  "extensionCodeFailed",
  "signInLinkFailed",
  "writeFloor",
  "consentExpired",
  "consentLoad",
  "revertEmailFailed",
]);
export type ErrorScreen = z.infer<typeof ErrorScreen>;
export const AccountMenuItem = z.enum([
  "getPlus",
  "settings",
  "plan",
  "sendFeedback",
  "connectExtension",
  "openWebApp",
  "signInAgain",
  "signOut",
  "enterCode",
  "signIn",
  "createAccount",
]);
export type AccountMenuItem = z.infer<typeof AccountMenuItem>;
export const SettingsSection = z.enum([
  "account",
  "voice",
  "cooking",
  "personalisation",
  "appearance",
  "keys",
  "connections",
  // Settings › YouTube playlists, until it became Following (OV-219); older builds still send it.
  "playlists",
  "following",
  "milestones",
  "shared",
  "plan",
  "usage",
  "privacy",
  "about",
]);
const NavPage = z.enum(["overviews", "projects", "ask", "queue"]);
const NavFrom = z.enum(["masthead", "sidebar", "queueLine"]);
const LinkCodeFrom = z.enum(["emailLink", "webApp"]);
const SignInCodeFrom = z.enum(["emailLink", "webApp", "emailCode"]);
export const OverviewMenuItem = z.enum([
  "editTopics",
  "editReason",
  "toggleRead",
  "chat",
  "share",
  "watchOnYouTube",
  "copyYouTubeLink",
  "readArticle",
  "copyArticleLink",
  "openEpisode",
  "copyEpisodeLink",
  "copyRecipe",
  "printRecipe",
  "regenerate",
  "addToProject",
  "openInWebApp",
  "sendFeedback",
  "delete",
]);
export type OverviewMenuItem = z.infer<typeof OverviewMenuItem>;

// reader.* and sharedPage.*: docs/architecture/analytics.md, "One overview's events".
export const overviewPageEvents = {
  tabs: {
    switched: event("The reader switches between the overview, transcript, article and chapters tabs", { tab: ReaderTabChoice }),
  },
  recipeParts: {
    switched: event("On a phone or in the panel, the reader switches a recipe between its ingredients and method tabs", {
      part: z.enum(["ingredients", "method"]),
    }),
  },
  headImage: {
    resized: event("The reader clicks or taps the image at the top of the note to show it full width or small, to the size chosen", {
      size: HeadImageSize,
    }),
  },
  readAlong: {
    lineChosen: event("The reader picks a line of the note to listen from"),
    followResumed: event("The reader asks the note to go back to the line being read aloud"),
    rangeFollowed: event(
      "The reader goes to the stretch of the video a key point, what stands out, a recipe video's step or one of the steps it gives comes from",
      {
        line: z.enum(["keyPoint", "standsOut", "recipeStep", "sourceStep"]),
        by: RangeReach,
      },
    ),
  },
  sourceSteps: {
    allShown: event("The reader shows every step of a long list of the steps a source gives", {
      steps: z.number().int().positive(),
    }),
    dubiousOpened: event("The reader opens why one of the steps a source gives is flagged dubious"),
    skipped: event("The reader skips the steps a source gives from the player bar, on to How to apply"),
  },
  cooking: {
    started: event(
      "The reader starts cooking a recipe step by step, from the method's heading, the button above the summary, the bar's Cook from here, or the place they left",
      {
        from: z.enum(["heading", "summary", "bar", "carryOn", "timer"]),
        step: z.number().int().positive(),
      },
    ),
    left: event("The reader leaves cooking step by step, by Done or by finishing, with how many actions they heard", {
      by: z.enum(["done", "finish"]),
      actionsHeard: z.number().int().nonnegative(),
      reachedLastStep: z.boolean(),
    }),
    timerStarted: event(
      "The reader starts a timer from a time in the step they are cooking, with its length and whether it was one end of a range",
      {
        seconds: z.number().int().positive(),
        step: z.number().int().positive(),
        range: z.boolean(),
      },
    ),
    timerEnded: event(
      "A cooking timer ends: dismissed once it rang, cancelled, stopped on leaving cooking step by step, by signing out, or by leaving a shared page",
      {
        by: z.enum(["dismissed", "cancelled", "left", "signedOut", "leftPage"]),
        rang: z.boolean(),
      },
    ),
    timersKept: event("The reader leaves cooking step by step and keeps this recipe's timers running, or ringing, outside it", {
      count: z.number().int().positive(),
      ringing: z.boolean(),
    }),
    timerOpenedOutside: event("The reader opens a timer's controls from outside cooking step by step"),
    backToStep: event(
      "The reader goes back into cooking step by step from a timer, at its action or, if the method changed, at the start",
      {
        landed: z.enum(["step", "start"]),
      },
    ),
    voiceMuted: event("The reader mutes or unmutes the voice in cooking step by step, by its button or by M", {
      muted: z.boolean(),
      by: z.enum(["button", "key"]),
    }),
  },
  watchAnyway: {
    followed: event("The reader goes to the stretch of the video the verdict says is worth watching", {
      by: RangeReach,
    }),
  },
  chapters: {
    transcriptOpened: event("The reader opens the transcript at a chapter's start"),
    videoOpened: event("The reader goes to a chapter's start in the video", { by: VideoReach }),
  },
  transcript: {
    searched: event("The reader searches the transcript, counted once they stop typing; never the words", {
      matches: z.number().int().nonnegative(),
    }),
    searchCleared: event("The reader clears the transcript search"),
    matchStepped: event("The reader steps to the previous or next search match", { direction: Direction }),
    copied: event("The reader copies the whole transcript"),
    exported: event("The reader downloads the transcript as a text file"),
    followResumed: event("The reader asks the transcript to follow the video again"),
    timestampChosen: event("The reader goes to a transcript block's moment in the video", { by: VideoReach }),
    backToChapters: event("The reader goes back to the chapter that opened the transcript"),
    retried: event("The reader tries loading a transcript that failed again"),
  },
  articleText: {
    searched: event("The reader searches an article's kept text, counted once they stop typing; never the words", {
      matches: z.number().int().nonnegative(),
    }),
    searchCleared: event("The reader clears the article text search"),
    matchStepped: event("The reader steps to the previous or next match in the article's text", { direction: Direction }),
    copied: event("The reader copies the article's whole kept text"),
  },
  playerBar: {
    mainPressed: event(
      "The reader presses the player's main button, named by what it showed and the state the player was in: `play` from `ready` is a listen begun, `play` from `paused` a listen carried on",
      { button: PlayerMainButton, state: PlayerState },
    ),
    skipped: event("The reader skips back or forward by the player's step", { direction: SkipDirection }),
    seeked: event("The reader moves the player's position with the scrubber"),
    rateChanged: event("The reader changes the playback speed, to the speed chosen", { rate: z.number().positive() }),
    actionChosen: event("The reader picks one of the player's offered actions", { action: PlayerBarAction }),
    reRecordChosen: event("The reader asks for the narration to be recorded again in their current voice"),
    voiceLinkFollowed: event("The reader follows the player's voice name to Settings › Narration voice"),
  },
} as const satisfies ScreenEvents;

export type OverviewPageEvents = typeof overviewPageEvents;

// Reader actions only, named feature.screen.action: docs/architecture/analytics.md, "Actions, not logs".
export const analyticsEvents = {
  reader: withOverviewId({
    ...overviewPageEvents,
    page: {
      opened: event("The reader opens an overview, with what its verdict said and the state it was in", {
        answer: z.enum([...WatchAnswer.options, "none"]),
        novelty: z.enum([...Novelty.options, "none"]),
        dubious: z.boolean(),
        read: z.boolean(),
        favourite: z.boolean(),
        // None with no block, or with the steps switch off (OV-250).
        steps: z.number().int().nonnegative(),
      }),
      neighbourFollowed: event("The reader steps to the previous or next overview from the reader's foot", {
        direction: Direction,
      }),
      backFollowed: event(
        "The reader goes back to all overviews, from the reader's head or from the bar's slot once the head has scrolled under it",
        {
          from: BackSource,
        },
      ),
      lineStepped: event("The reader steps a line of the note with the [ and ] keys", { direction: Direction }),
    },
    overview: {
      readSwitched: event("The reader marks the overview read or unread, to the state chosen", {
        read: z.boolean(),
        from: OverviewControl,
      }),
      favouriteSwitched: event("The reader favourites or unfavourites the overview, to the state chosen", {
        favourite: z.boolean(),
        from: OverviewControl,
      }),
      listenPressed: event("The reader presses Listen in the reader's head, to the state chosen", { listening: z.boolean() }),
    },
    // Never which question: it can name the reader's own life (docs/features/follow-up-questions.md).
    followUps: {
      asked: event(
        "The reader takes a question to ask next to their assistant, which one, whether it was filled in or copied, whether it is connected, whether the question was asked from where the reader stands, and its place in the list",
        {
          assistant: FollowUpAssistant,
          handOff: FollowUpHandOffKind,
          connected: z.boolean(),
          forReader: z.boolean(),
          position: z.number().int().positive(),
        },
      ),
      setChanged: event("The reader shows a different three questions to ask next, and which set it moved to", {
        set: z.number().int().positive(),
        sets: z.number().int().positive(),
      }),
      assistantChosen: event("The reader chooses which assistant questions open in, on a first tap or from Change", {
        assistant: FollowUpAssistant,
        from: FollowUpAssistantChosenFrom,
      }),
      answerPlaceChosen: event(
        "Where chat is offered, the reader chooses whether a tapped question is answered here or opens their assistant",
        {
          here: z.boolean(),
        },
      ),
      questionCopied: event("The reader copies a question alone from the first-tap menu"),
      connectionSetUpFollowed: event("The reader follows Set up a connection from the first-tap menu to Settings › Connections"),
    },
    // Never the question or the answer (docs/features/chats.md).
    chat: {
      asked: event(
        "The reader asks a question about the overview, where from, whether it starts a new conversation, how many overviews, projects and topics it newly pins and sets aside, and whether Search my library is on",
        {
          from: ChatAskedFrom,
          newConversation: z.boolean(),
          pinnedOverviews: z.number().int().nonnegative().optional(),
          pinnedProjects: z.number().int().nonnegative().optional(),
          pinnedTopics: z.number().int().nonnegative().optional(),
          setAside: z.number().int().nonnegative().optional(),
          searchLibrary: z.boolean().optional(),
          answersFrom: ChatAnswerSources.optional(),
          plan: Plan.optional(),
        },
      ),
      answersFromChanged: event("The reader changes where answers come from in an overview's chat, from what to what (OV-315)", {
        from: ChatAnswerSources,
        to: ChatAnswerSources,
        plan: Plan.optional(),
      }),
      webPagesOpened: event("The reader opens the line naming the web pages an answer read (OV-315)"),
      sourcesAdded: event(
        "A question's answer began, with how many overviews it read as pinned and how many search found, counted by code",
        {
          pinned: z.number().int().nonnegative(),
          found: z.number().int().nonnegative(),
        },
      ),
      sourcePinned: event('The reader pins an overview, a project or a topic with "@" for the next question', {
        kind: z.enum(["overview", "project", "topic"]),
        plan: Plan.optional(),
      }),
      sourceRemoved: event("The reader removes a source from the next question, or clears them all", { all: z.boolean() }),
      searchLibrarySwitched: event("The reader turns Search my library on or off for the conversation", { on: z.boolean() }),
      sourcesMenuOpened: event("The reader opens an answer's Sources menu, with how many sources it lists", {
        sources: z.number().int().nonnegative(),
      }),
      answered: event("An answer to the reader's question settled, what it was about, whether the source covered it, and what it cited", {
        about: ChatAbout,
        inSource: z.boolean(),
        sourceCitations: z.number().int().nonnegative(),
        overviewCitations: z.number().int().nonnegative(),
        conversationCitations: z.number().int().nonnegative(),
        otherOverviewCitations: z.number().int().nonnegative(),
        answersFrom: ChatAnswerSources.optional(),
        webCitations: z.number().int().nonnegative().optional(),
        webUnavailable: z.boolean().optional(),
        plan: Plan.optional(),
      }),
      answerFailed: event("An answer failed while it was being written, so nothing was stored or counted", {
        answersFrom: ChatAnswerSources.optional(),
      }),
      waited: event("A question was turned away by a wait, and which, and what it was about", { wait: ChatWait, about: ChatAbout }),
      citationFollowed: event(
        "The reader follows an answer's citation, and to what; to the overview, which part and, unless it changed since, which item, never its text",
        {
          to: ChatCitationTarget,
          part: z.enum(OVERVIEW_PARTS).optional(),
          index: z.number().int().nonnegative().optional(),
        },
      ),
      opened: event("The reader opens chat beside the note, and from where", { from: ChatOpenedFrom }),
      closed: event("The reader closes chat"),
      stopped: event("The reader stops an answer while it is being written; it isn't stored or counted"),
      answerCopied: event("The reader copies an answer"),
      plansFollowed: event("The reader follows a spent month's wait, or the meter's warning, in chat to Settings › Plan"),
      meterShown: event("The chat meter first shows a state in an overview's chat, once per state while the panel is open (OV-376)", {
        state: ChatMeterState,
        plan: Plan,
      }),
      continuedIn: event(
        "The reader takes the conversation to their assistant, which one, filled in or copied, and whether it is connected",
        {
          assistant: FollowUpAssistant,
          handOff: FollowUpHandOffKind,
          connected: z.boolean(),
        },
      ),
      conversationOpened: event("The reader opens one of the overview's earlier conversations"),
      conversationDeleted: event("The reader deletes a conversation about the overview"),
      conversationsSearched: event("The reader searches the overview's conversations, counted once they stop typing; never the words", {
        matches: z.number().int().nonnegative(),
      }),
    },
    dubiousReasons: {
      opened: event(
        "The reader opens why the overview is marked dubious, with how many reasons it saved; none means it was made before reasons were",
        {
          reasonsSaved: z.number().int().min(0).max(MAX_DUBIOUS_CLAIMS),
        },
      ),
      momentFollowed: event("The reader goes to a dubious claim's moment in the video", { by: VideoReach }),
      markedWrong: event("The reader says the dubious flag looks wrong"),
    },
    // Never which tag: a tag is the reader's own word (docs/architecture/analytics.md).
    relatedByTag: {
      tagFollowed: event("The reader follows one of the overview's tags to the library filtered by it"),
      overviewOpened: event("The reader opens an overview listed as sharing tags with this one, and how many it shares", {
        sharedTags: z.number().int().positive(),
      }),
      moreShown: event("The reader shows or hides the related overviews past the first three", { shown: z.boolean() }),
    },
    actionsMenu: {
      opened: event("The reader opens the overview's ⋯ menu"),
      closed: event("The reader closes the overview's ⋯ menu without choosing anything"),
      itemChosen: event("The reader picks an item from the overview's ⋯ menu", { item: OverviewMenuItem }),
    },
    topics: {
      added: event("The reader files the overview under a topic", { topicId: TopicId }),
      removed: event("The reader takes the overview out of a topic", { topicId: TopicId }),
      created: event("The reader creates a new topic from the overview's topic picker"),
      searched: event("The reader searches the topic picker, counted once they stop typing; never the words", {
        matches: z.number().int().nonnegative(),
      }),
      pickerClosed: event("The reader closes the overview's topic picker"),
    },
    captureReason: {
      saved: event("The reader saves why they saved the overview; never the reason itself", { edited: z.boolean() }),
      removed: event("The reader removes why they saved the overview"),
      cancelled: event("The reader closes the capture reason editor without saving"),
    },
    deleteDialog: {
      confirmed: event("The reader confirms deleting the overview"),
      cancelled: event("The reader backs out of deleting the overview"),
    },
    shareDialog: {
      created: event("The reader makes a share link for the overview"),
      updated: event("The reader replaces the shared copy with the overview as it is now"),
      audioAdded: event("The reader adds audio rendered since sharing to the shared copy, behind the same link"),
      stopAsked: event("The reader asks to stop sharing the overview, before confirming"),
      stopped: event("The reader confirms stopping sharing the overview"),
      stopCancelled: event("The reader backs out of stopping sharing the overview"),
      linkCopied: event("The reader copies the overview's share link"),
      systemShareOpened: event("The reader hands the share link to their device's own share sheet"),
      signInChosen: event("The reader chooses to sign in from the share dialog, which needs an account"),
      closed: event("The reader closes the share dialog"),
    },
  }),
  extension: {
    injectedButton: {
      pressed: event("The reader presses the button the extension puts on a YouTube video, and what it did", {
        outcome: z.enum(["openedHeld", "keysNeeded", "accountNeeded", "started"]),
      }),
    },
    sidePanel: {
      opened: event("The reader opens the extension's side panel"),
    },
  },
  app: {
    masthead: {
      homeChosen: event("The reader follows the wordmark home"),
      notNowChosen: event("The reader leaves sign-in or account creation with Not now"),
    },
    nav: {
      pageChosen: event("The reader goes to a top-level page from the masthead, the sidebar or the queue line", {
        page: NavPage,
        from: NavFrom,
      }),
      quickAccessChosen: event("The reader opens a project or a topic listed in the sidebar", { kind: z.enum(["project", "topic"]) }),
    },
    sidebar: {
      toggled: event("The reader shows or hides the sidebar, by its button or the [ key", {
        open: z.boolean(),
        by: z.enum(["button", "key"]),
      }),
    },
    accountMenu: {
      opened: event("The reader opens the account menu"),
      closed: event("The reader closes the account menu without choosing anything"),
      itemChosen: event("The reader picks an item from the account menu", { item: AccountMenuItem }),
    },
    errorState: {
      actionChosen: event("The reader takes the way out a dead-end screen offers: trying again, or leaving for the video", {
        screen: ErrorScreen,
      }),
      backChosen: event("The reader goes back to their overviews from a dead-end screen", { screen: ErrorScreen }),
    },
    staleClientBanner: {
      updateChosen: event("The reader reloads or updates the app from the newer-version banner"),
      dismissed: event("The reader dismisses the newer-version banner"),
    },
  },
  player: {
    miniPlayer: {
      overviewOpened: event("The reader opens the playing overview from the mini-player", { overviewId: OverviewId }),
      skipped: event("The reader skips back or forward from the mini-player", {
        overviewId: OverviewId,
        direction: SkipDirection,
      }),
      playToggled: event("The reader plays or pauses from the mini-player, to the state chosen", {
        overviewId: OverviewId,
        playing: z.boolean(),
      }),
      stopped: event("The reader stops and closes the mini-player", { overviewId: OverviewId }),
    },
    playback: {
      started: event(
        "The reader's listen makes its first sound, audio or the pacer: once per listen, so a play carried on from paused is not another",
        { overviewId: OverviewId, source: PlaybackSource },
      ),
      firstSound: event(
        "The reader hears the narration, or sees the pacer move, after starting a listen: how long they waited in milliseconds, where they pressed play, whether it was audio or the pacer, whether the press waited on the audio being made, and whether that audio played while still being made. A resume from paused sends nothing",
        {
          overviewId: OverviewId,
          waitMs: z.number().int().min(0).max(MAX_FIRST_SOUND_WAIT_MS),
          from: PlaybackFrom,
          source: PlaybackSource,
          prepared: z.boolean(),
          streamed: z.boolean().optional(),
        },
      ),
      waitedAhead: event(
        "The reader moved to a part of the note still being made and waited for it: how long in milliseconds, and whether its sound came or they moved on first",
        {
          overviewId: OverviewId,
          waitMs: z.number().int().min(0).max(MAX_FIRST_SOUND_WAIT_MS),
          outcome: z.enum(["played", "abandoned"]),
        },
      ),
      ended: event(
        "The reader's listen ends: how much of the note was actually played as a share of its length in whole tens, with a skipped stretch not counted and a stretch heard twice counted once; why it ended; and whether the narration opened by naming the video, which tells OV-69's narration from renders made before it",
        {
          overviewId: OverviewId,
          source: PlaybackSource,
          percentHeard: z.number().int().min(0).max(100).multipleOf(10),
          reason: ListenEnd,
          withOpening: z.boolean(),
        },
      ),
    },
  },
  plus: {
    savedLocallyNote: {
      createAccountChosen: event("The reader follows Create account from the note that a new overview is saved only on this browser"),
      dismissed: event("The reader dismisses the note that a new overview is saved only on this browser"),
    },
    planPanel: {
      recheckChosen: event("The reader asks to check their plan again after it couldn't be checked"),
    },
    prompt: {
      shown: event("A place Plus is offered came on screen, once per showing (OV-351)", { variant: PlanPromptVariant, plan: Plan }),
      chosen: event("The reader acted on a place Plus is offered: See plans, Not now, ×, Keep it until the reset, or Tell me when", {
        variant: PlanPromptVariant,
        plan: Plan,
        outcome: PlanPromptOutcome,
        tellMeWhen: Plan.optional(),
      }),
    },
  },
  account: {
    revertPage: {
      used: event("The old address moved an account back to itself from the mail's link, which ended every session"),
      refused: event("A revert link could not move the account back", { reason: EmailChangeRevertRefusal }),
    },
    signIn: {
      linkRequested: event("The reader asks for a sign-in link; never the address", {
        intent: AuthIntent,
        from: z.enum(["signInPage", "consentScreen"]),
        resend: z.boolean(),
      }),
      differentEmailChosen: event("The reader goes back to use a different email address", {
        from: z.enum(["checkEmail", "enterCode", "consentScreen"]),
      }),
      switchChosen: event("The reader switches between signing in and creating an account", { to: AuthIntent }),
      serverFieldShown: event("The reader asks to name a different server to sign in to"),
      codeSubmitted: event("The reader types a code to sign in, into the extension or, from the mail, into the web app; never the code", {
        from: SignInCodeFrom,
      }),
      emailCodeChosen: event("The reader chooses to sign the web app in with the code from the mail rather than its link"),
      webAppCodeChosen: event("The reader chooses to sign the extension in with a code from the web app"),
      emailInsteadChosen: event("The reader goes back from entering a code to signing in by email"),
      welcomeDone: event("The reader leaves the welcome shown after signing in"),
      notYouChosen: event("The reader signs out from the consent screen's Not you?"),
      libraryMoved: event(
        "Signing in moved this device's overviews into the account: how many were added, and how many the account already had a copy of",
        { moved: z.number().int().nonnegative(), alreadyThere: z.number().int().nonnegative() },
      ),
    },
    linkCode: {
      copied: event("The reader copies a code for signing the extension in", { from: LinkCodeFrom }),
      renewed: event("The reader asks for a new code for signing the extension in"),
    },
    signOut: {
      finished: event(
        "The reader's sign-out went through: what its last sync left unsent, what the server had refused, whether the device was offline and whether the sync was given up on",
        {
          pending: z.number().int().nonnegative(),
          stuck: z.number().int().nonnegative(),
          offline: z.boolean(),
          timedOut: z.boolean(),
        },
      ),
    },
    signedOutGate: {
      chosen: event("A reader with no account follows Sign in or Create an account from the page shown in place of overviews", {
        way: z.enum(["signIn", "createAccount"]),
      }),
    },
    movedNotice: {
      dismissed: event("The reader closes the notice saying which overviews signing in added to the account"),
    },
  },
  onboarding: {
    start: {
      linkSubmitted: event("A reader with no account gives the home page a link to start their first overview", {
        kind: z.enum(["video", "playlist", "article", "episode"]),
      }),
      linkRefused: event("A reader with no account gives the home page something that isn't a link we can read"),
      sampleChosen: event(
        "A reader with no account starts onboarding from one of Start's samples: where it sat in the list and its kind, never its title or link",
        {
          sample: z.number().int().nonnegative(),
          kind: z.enum(["video", "article", "recipe", "podcast"]),
        },
      ),
    },
    step: {
      shown: event("A screen of onboarding is shown", { kind: OnboardingKind.optional(), step: OnboardingStep }),
      skipped: event("The reader skips a screen of onboarding, which keeps its default", {
        kind: OnboardingKind.optional(),
        step: OnboardingStep,
      }),
      backChosen: event("The reader goes back a screen in onboarding", { kind: OnboardingKind.optional(), step: OnboardingStep }),
    },
    video: {
      differentLinkChosen: event("The reader says the video found isn't the one they meant, and goes back to Start", {
        kind: OnboardingKind.optional(),
      }),
      differentVideoChosen: event("The reader starts a playlist's first overview from another of its videos", {
        kind: OnboardingKind.optional(),
      }),
    },
    topics: {
      continued: event(
        "The reader leaves the topics screen: how many starter topics they picked and how many they typed, how many were suggested from the source and by what, and how many of those they picked",
        {
          kind: OnboardingKind.optional(),
          picked: z.number().int().nonnegative(),
          typed: z.number().int().nonnegative(),
          suggested: z.number().int().nonnegative(),
          pickedSuggested: z.number().int().nonnegative(),
          // Code-matched while the model's answer was pending, after it failed, or with no model asked.
          suggestedBy: z.enum(["model", "code-pending", "code-failed", "code-only", "none"]),
        },
      ),
    },
    aboutYou: {
      continued: event("The reader leaves About you; never what it says, only how it was made", {
        kind: OnboardingKind.optional(),
        who: z.number().int().nonnegative(),
        time: z.number().int().nonnegative(),
        focus: z.number().int().nonnegative(),
        typed: z.number().int().nonnegative(),
      }),
    },
    overview: {
      seenEarly: event("The reader follows See your overview before the questions are done", {
        kind: OnboardingKind.optional(),
        step: OnboardingStep,
      }),
      failed: event(
        "Onboarding's overview couldn't be made, the screen the reader was on when it failed, and whether their account already existed",
        { kind: OnboardingKind.optional(), step: OnboardingStep, afterAccount: z.boolean() },
      ),
      arrived: event(
        "Onboarding's overview reached the account after the account was made: how long the reader had waited for it, in seconds, and on which screen",
        { kind: OnboardingKind.optional(), seconds: z.number().int().nonnegative(), step: OnboardingStep },
      ),
      retried: event("The reader tries onboarding's overview again after it failed, and where they pressed Try again", {
        kind: OnboardingKind.optional(),
        from: z.enum(["preview", "account", "plan", "readFailure"]),
      }),
    },
    account: {
      chosen: event("The reader picks how to get to the overview: a new account, or one they have", {
        kind: OnboardingKind.optional(),
        way: AuthIntent,
      }),
      landed: event(
        "The reader's sign-in from the account screen lands, by which way, and whether their overview was ready, still being written, or had failed",
        { kind: OnboardingKind.optional(), way: AuthIntent, overview: z.enum(["ready", "writing", "failed"]) },
      ),
    },
    plan: {
      chosen: event("The reader picks a plan and goes on to their first overview", { kind: OnboardingKind.optional(), plan: Plan }),
    },
    nextSteps: {
      chosen: event(
        "The reader follows a next step under their first overview: making their own after a sample, the extension or their AI",
        { kind: OnboardingKind.optional(), step: z.enum(["own", "extension", "ai"]) },
      ),
      dismissed: event("The reader dismisses a next step under their first overview", {
        kind: OnboardingKind.optional(),
        step: z.enum(["own", "extension", "ai"]),
      }),
    },
    finished: {
      revealed: event(
        "Onboarding ends on the reader's first overview, by a new account or one they had, made from a link or saved from a sample or a shared page",
        { kind: OnboardingKind.optional(), way: AuthIntent, from: z.enum(["link", "sample", "share"]) },
      ),
    },
    spend: {
      released: event(
        "Onboarding's paid work began: the reader had an account and their answers were in it; how long after the link was read, in seconds, which says whether the value shown before the account was enough",
        { kind: OnboardingKind.optional(), seconds: z.number().int().nonnegative() },
      ),
    },
    wait: {
      setupOpened: event("A set-up was opened while the first overview was written (327m)", {
        kind: OnboardingKind.optional(),
        setup: z.enum(["appearance", "extension", "connect"]),
      }),
    },
  },
  analyticsConsent: {
    prompt: {
      accepted: event(
        "A reader with no account allows analytics, the first event they send; asked on onboarding's screen, or before OV-101 by the library's first ask or its ask after what is counted changed",
        { asked: z.enum(["first", "again", "onboarding"]) },
      ),
    },
    settings: {
      switched: event(
        "The reader turns Analytics on or off in Settings › Privacy; sent before an off takes effect, so it is the last event under that yes",
        { on: z.boolean() },
      ),
    },
  },
  settings: {
    page: {
      sectionOpened: event("The reader opens a section of Settings from its list", { section: SettingsSection }),
      backToSettingsChosen: event(
        "The reader goes back from a section to the list of Settings, from the section's own link or from the bar's slot",
        {
          from: BackSource,
        },
      ),
      overviewsChosen: event("The reader leaves Settings for their overviews, from the page's own link or from the bar's slot", {
        from: BackSource,
      }),
    },
    apiKeys: {
      keySaved: event(
        "The reader adds a provider's key and it is accepted; never the key itself, only whose it is, how many models came back, and whether this became the provider overviews are generated with",
        { provider: Provider, modelsListed: z.number().int(), becameChoice: z.boolean() },
      ),
      keyRefused: event("A key the reader added was not accepted by its provider", { provider: Provider }),
      keyRemoved: event("The reader removes one provider's key from this device", {
        provider: Provider,
        wasChoice: z.boolean(),
      }),
      allKeysRemoved: event("The reader removes every key from this device", { removed: z.number().int() }),
      providerChosen: event("The reader changes which provider overviews are generated with", {
        provider: Provider,
        // From a dead end: the choice synced to a device with no key for it (design 110g).
        from: z.enum(["picker", "no-key-here"]),
      }),
      modelChosen: event("The reader chooses a model for one provider", {
        provider: Provider,
        // Whether it came from the few we describe or the rest the key can reach.
        known: z.boolean(),
      }),
      modelsListFailed: event("A provider would not list its models, so the picker fell back to the ones we know", {
        provider: Provider,
      }),
    },
    voice: {
      chosen: event("The reader chooses the voice their notes are narrated in", { voice: NarrationVoice }),
      samplePlayed: event("The reader plays a voice's sample", { voice: NarrationVoice }),
      sampleStopped: event("The reader stops a voice's sample", { voice: NarrationVoice }),
      samplesRetried: event("The reader tries loading the voice samples again"),
    },
    cooking: {
      timerSoundChosen: event("The reader chooses the sound a cooking timer rings with", { sound: TimerSound }),
      timerSoundPlayed: event("The reader plays a timer sound to hear it", { sound: TimerSound }),
      timerSoundStopped: event("The reader stops a timer sound they were hearing", { sound: TimerSound }),
      readStepsAloudChosen: event("The reader turns Read steps aloud on or off for cooking step by step", { on: z.boolean() }),
    },
    personalisation: {
      aboutYouSaved: event("The reader saves About you in Settings › Personalisation, or clears it; never what it says", {
        set: z.boolean(),
      }),
      learningSwitched: event("The reader turns Keep learning on or off", { on: z.boolean() }),
      profileSharingSwitched: event("The reader lets connected assistants read what is known about them, or stops them", {
        on: z.boolean(),
      }),
      learnedItemRemoved: event("The reader removes a learned item in Settings; never what it says", {}),
      profilePassRan: event("A profile pass finished; never what it found", {
        added: z.number().int().nonnegative(),
        key: z.enum(["own", "ours"]),
      }),
      profilePassFailed: event("A profile pass failed; the reader isn't told", { key: z.enum(["own", "ours"]) }),
      learnedNoticeShown: event("The learned-item notice shows on the library", { items: z.number().int().positive() }),
      learnedItemUndone: event("The reader undoes a learned item from the notice; never what it says", {}),
      learnedNoticeSeen: event("The reader follows See from the learned-item notice", {}),
      sectionSwitched: event("The reader turns one section of their future overviews on or off in Settings › Personalisation", {
        section: SectionsEnabled.keyof(),
        on: z.boolean(),
      }),
      projectFilingSwitched: event("The reader turns filing new overviews into their projects on or off in Settings › Personalisation", {
        on: z.boolean(),
      }),
    },
    appearance: {
      themeChosen: event("The reader chooses System, Light or Dark in Settings › Appearance", { theme: ThemeMode }),
      accentChosen: event("The reader chooses an accent colour in Settings › Appearance", { accentColour: AccentColour }),
      headImageChosen: event("The reader chooses Small or Full width for the image at the top of a note in Settings › Appearance", {
        size: HeadImageSize,
      }),
    },
    sharedLinks: {
      linkCopied: event("The reader copies a share link from Settings › Shared links", { overviewId: OverviewId }),
      stopAsked: event("The reader asks to stop sharing from Settings › Shared links", { overviewId: OverviewId }),
      stopped: event("The reader confirms stopping sharing from Settings › Shared links", { overviewId: OverviewId }),
      stopCancelled: event("The reader keeps sharing after asking to stop in Settings › Shared links", {
        overviewId: OverviewId,
      }),
    },
    sync: {
      syncNowChosen: event("The reader asks to sync now"),
      signOutChosen: event("The reader signs out from Settings", { signedOutAtServer: z.boolean() }),
      connectExtensionChosen: event("The reader follows Connect the extension from Settings"),
      signInChosen: event("The reader follows Sign in from Settings"),
      createAccountChosen: event("The reader follows Create account from Settings"),
      nameSaved: event("The reader saves their first name from Settings › Account, or clears it", { cleared: z.boolean() }),
      verificationAsked: event(
        "The reader presses Change on their email and a code goes to their current address first, or the session was fresh enough to skip it",
        { required: z.boolean() },
      ),
      verificationConfirmed: event("The reader's code from their current address is accepted"),
      verificationRefused: event("The reader's code from their current address is refused", { reason: CodeRefusal }),
      emailChangeAsked: event("The reader asks to move their account to a new address, and a code goes to it"),
      emailChangeConfirmed: event("The reader's code from the new address is accepted and the account moves"),
      emailChangeRefused: event("The reader's email change is refused", { reason: EmailChangeRefusal }),
      deleteAccountStarted: event(
        "The reader presses Continue on Delete your account, and a code goes to their address unless the session is fresh",
      ),
      deleteAccountConfirmed: event(
        "The reader confirms deleting their account; sent before the request, so it is erased with everything else under the account",
      ),
      deleteAccountRefused: event("The reader's deletion did not happen, and why", { reason: DeleteAccountRefusal }),
    },
  },
  capture: {
    // Lengths are whole minutes of feed audio, absent where it gives none (OV-305).
    episodeTranscription: {
      asked: event("After Create, no words were found and the reader is asked whether to transcribe the episode (design 305c-2)", {
        from: CaptureEntry,
        episodeMinutes: z.number().optional(),
      }),
      chosen: event(
        "A transcription starts: chosen on the card before Create, after Create's question, as a try again, or free because the reader transcribed it in the last day or it's on its way",
        { from: CaptureEntry, when: TranscribeChoice, episodeMinutes: z.number().optional(), source: TranscribedSource.optional() },
      ),
      finished: event(
        "An episode's words came back from transcribing; how long the reader waited for a transcriber to start and then for the words, measured by the app, and how many of its lines and words were heard as music",
        {
          from: CaptureEntry,
          waitedMs: z.number(),
          transcribingMs: z.number(),
          episodeMinutes: z.number().optional(),
          source: TranscribedSource.optional(),
          // Counts only, never the words; absent from a transcriber that doesn't say (OV-434).
          segments: z.number().int().nonnegative().optional(),
          musicSegments: z.number().int().nonnegative().optional(),
          words: z.number().int().nonnegative().optional(),
          musicWords: z.number().int().nonnegative().optional(),
        },
      ),
      failed: event("A transcription ended without words, or our server wouldn't start it, and why; nothing was counted", {
        from: CaptureEntry,
        reason: TranscriptionStop,
        source: TranscribedSource.optional(),
      }),
    },
    // Asked once at a save after onboarding skipped it (OV-356); never what the sentence says.
    aboutYouAsk: {
      shown: event("About you is asked before this overview is written, because the reader's About you is empty", {
        plan: Plan,
        from: CaptureEntry,
        sourceKind: AboutYouAskKind,
      }),
      continued: event("The reader leaves the About you ask with Continue, and how many entries each part holds", {
        plan: Plan,
        from: CaptureEntry,
        sourceKind: AboutYouAskKind,
        who: z.number().int().nonnegative(),
        time: z.number().int().nonnegative(),
        focus: z.number().int().nonnegative(),
        typed: z.number().int().nonnegative(),
      }),
      skipped: event(
        "The reader leaves the About you ask with Skip, or closes it by ×, Escape, the scrim or a drag, and it isn't asked again",
        {
          plan: Plan,
          from: CaptureEntry,
          sourceKind: AboutYouAskKind,
          how: AboutYouSkip,
        },
      ),
    },
    newOverview: {
      started: event("The reader asks for an overview of a video, and where they asked from", { from: CaptureEntry }),
      finished: event(
        "An overview the reader asked for is made and saved, on which key, provider and model, with the novelty it came out at, whether it named what stands out, how many of its tags were already in the library, whether How to apply was written and how many actions it holds, whether anything about the reader was sent, and for a recipe video how many ingredients it gave and how many of them the video said, and the source's measured length with how many key points and chapters the note holds against the most key points its length allowed, for an article how many links it offered and how many the note names as resources and whether a recipe marked not free was shown on its page, how many questions to ask next it kept, how many of the reader's projects it was filed into, and the kind of note it got, for a short platform post its platform, where its words came from and how many its caption gave once cleaned; its duration measured by the app, and how much of it was writing, from the source's words in hand to the overview saved",
        {
          overviewId: OverviewId,
          from: CaptureEntry,
          transcriptSource: CaptureTranscriptSource,
          durationMs: z.number().int().nonnegative(),
          // Estimates a wait's last stage; absent where writing never began (OV-326).
          writingMs: z.number().int().nonnegative().optional(),
          reasonGiven: z.boolean(),
          novelty: z.enum([...Novelty.options, "none"]),
          standsOut: z.boolean(),
          tagsReused: z.number().int().nonnegative(),
          tagsAdded: z.number().int().nonnegative(),
          howToApplyWritten: z.boolean().optional(),
          howToApplyItems: z.number().int().nonnegative().optional(),
          personalised: z.boolean().optional(),
          // Counts only: ingredient lines, and how many the video said (OV-122).
          recipeIngredients: z.number().int().nonnegative().optional(),
          recipeIngredientsSaid: z.number().int().nonnegative().optional(),
          // Counts only, measured by code; absent for a recipe page, which has no budget (OV-87).
          sourceWords: z.number().int().nonnegative().optional(),
          keyPoints: z.number().int().nonnegative().optional(),
          keyPointCeiling: z.number().int().positive().optional(),
          chapters: z.number().int().nonnegative().optional(),
          // Counts only, never an address; absent for a video (OV-203).
          articleLinks: z.number().int().nonnegative().optional(),
          articleResources: z.number().int().nonnegative().optional(),
          // Never the site; only for a page whose declared recipe is marked not free (OV-446).
          hiddenRecipe: HiddenRecipe.optional(),
          // Never their text; up to nine (OV-266).
          followUpQuestions: z.number().int().nonnegative().optional(),
          // Up to one in three, none without a real connection or a profile (OV-266).
          readerQuestions: z.number().int().nonnegative().optional(),
          // Never which; absent when filing was off, with no projects, or on regeneration (OV-318).
          projectsFiled: z.number().int().nonnegative().optional(),
          // The kind of note it got, after any fallback to the default note (OV-275).
          noteKind: NoteKind.optional(),
          // Counts only, never the caption; absent for anything but a TikTok, Instagram or Facebook post (OV-434).
          wordSource: WordSource.optional(),
          captionWords: z.number().int().nonnegative().optional(),
          // Which platform, never the post; with noteKind it counts the recipes found in posts (OV-450).
          clipPlatform: z.enum(["tiktok", "instagram", "facebook"]).optional(),
          // After any fallback; provider and model absent when our server didn't say them (OV-255).
          key: GenerationKey.optional(),
          provider: Provider.optional(),
          model: ModelId.optional(),
        },
      ),
      failed: event("An overview the reader asked for could not be made, why, and on which key, provider and model", {
        from: CaptureEntry,
        failure: CaptureFailure,
        durationMs: z.number().int().nonnegative(),
        // Absent when it failed before any key was tried (OV-255).
        key: GenerationKey.optional(),
        provider: Provider.optional(),
        model: ModelId.optional(),
      }),
      alreadyHeld: event(
        "The reader asks for a link the library already holds: an overview, an item saved without one, or one waiting in the queue, so nothing is made",
        {
          from: CaptureEntry,
          overviewId: OverviewId,
          held: z.enum(["overview", "saved", "queued"]).optional(),
        },
      ),
    },
    newOverviewDialog: {
      opened: event("The reader opens the new overview dialog", { from: z.enum(["newButton", "statusStrip"]) }),
      closed: event("The reader closes the new overview dialog, leaving any run going", { run: z.enum(["none", ...RunState.options]) }),
      runCancelled: event("The reader cancels an overview being made"),
      runDismissed: event("The reader dismisses a finished or failed run", { run: RunState }),
      readChosen: event("The reader opens the overview they just made", {
        overviewId: OverviewId,
        from: z.enum(["dialog", "statusStrip", "panel"]),
      }),
    },
    newOverviewForm: {
      wallShown: event("A Free or BYO Plus reader tried to save at the monthly limit and met the soft wall (327aa)", { plan: Plan }),
      plansOpened: event("The plans modal opened, and from where (327ah)", { from: z.enum(["wall"]) }),
      linkEntered: event("The reader types or pastes a video link, counted once they stop; never the link", {
        recognised: z.boolean(),
        from: z.enum(["dialog", "home"]),
      }),
      linkRefused: event("The reader submits something that isn't a link we can read", { from: z.enum(["dialog", "home"]) }),
      articleLinkFailed: event(
        "A pasted article link couldn't be read by our server, why, and whether the reader was sent to the extension",
        {
          from: z.enum(["dialog", "home"]),
          failure: CaptureFailure,
          sentToExtension: z.boolean(),
        },
      ),
      watchingVideoUsed: event("The reader fills the link with the video they're watching"),
      clipboardPasted: event("The reader fills the link from the clipboard"),
      keysLinkFollowed: event("The reader follows the link to set up their keys before making an overview", {
        from: z.enum(["dialog", "home", "panel"]),
      }),
    },
    limitMessage: {
      shown: event("The reader meets a limit where they generate: which quota ran out, on which plan, and where", {
        quota: LimitQuota,
        plan: Plan,
        from: GenerateSurface,
      }),
      wayChosen: event("The reader takes a way round a limit from its message, or from the queue waiting at it", {
        way: LimitWay,
        from: z.enum([...GenerateSurface.options, "queueStrip", "queuePage"]),
      }),
    },
    captureReason: {
      typed: event("The reader types why they saved an overview while it's made, once they stop; never the reason"),
    },
    panel: {
      createChosen: event("The reader asks the side panel for an overview of the video or article in front of it", {
        again: z.boolean(),
      }),
      readChosen: event("The reader opens the overview the library already holds for this video", {
        overviewId: OverviewId,
      }),
    },
    onThisTab: {
      shown: event("The panel tells a reader with a note open that the tab has moved on to something else", {
        offer: TabOffer,
      }),
      followed: event("The reader takes up what the panel offers for the thing now on the tab", { offer: TabOffer }),
      dismissed: event("The reader dismisses the line saying the tab has moved on", { offer: TabOffer }),
    },
  },
  playlists: {
    link: {
      choiceMade: event("The reader says whether a video link inside a playlist meant the video or the whole playlist", {
        choice: z.enum(["video", "playlist"]),
      }),
    },
    preview: {
      followed: event(
        "The reader follows a playlist from its preview, with or without the videos already in it; the counts are the app's",
        {
          from: PlaylistEntryPoint,
          backfill: z.boolean(),
          videos: z.number().int().nonnegative(),
          queued: z.number().int().nonnegative(),
          pace: PlaylistPace,
          paceIsDefault: z.boolean(),
          order: PlaylistOrder,
          orderIsDefault: z.boolean(),
        },
      ),
      cancelled: event("The reader closes a playlist's preview without following it", { from: PlaylistEntryPoint }),
      refused: event("A pasted playlist could not be followed, and the reader was told why", {
        from: PlaylistEntryPoint,
        reason: PlaylistRefusal,
      }),
    },
    settings: {
      lookupChosen: event("The reader looks up a playlist to follow from Settings › YouTube playlists"),
      unfollowAsked: event("The reader asks to unfollow a playlist, before confirming"),
      unfollowed: event("The reader unfollows a playlist, and how many of its waiting videos went with it", {
        waitingRemoved: z.number().int().nonnegative(),
      }),
      unfollowKept: event("The reader keeps following a playlist after asking to unfollow it"),
      paceChanged: event("The reader changes a followed playlist's pace, and how many of its videos were waiting then", {
        pace: PlaylistPace,
        waiting: z.number().int().nonnegative(),
      }),
      defaultPaceChanged: event("The reader changes the pace newly followed playlists start at", { pace: PlaylistPace }),
      orderChanged: event("The reader changes the order a followed playlist is made in, and how many of its videos were waiting then", {
        order: PlaylistOrder,
        waiting: z.number().int().nonnegative(),
      }),
      defaultOrderChanged: event("The reader changes the order newly followed playlists are made in", { order: PlaylistOrder }),
    },
    fromLine: {
      playlistOpened: event("The reader opens, on YouTube, the playlist an overview came from", { overviewId: OverviewId }),
      manageChosen: event("The reader follows Manage from an overview's From line to Settings", { overviewId: OverviewId }),
    },
  },
  queue: {
    controls: {
      paused: event("The reader pauses the capture queue", { from: QueueControl }),
      resumed: event("The reader resumes the capture queue", { from: QueueControl }),
      opened: event("The reader opens the queue page", { from: z.enum(["strip", "libraryGroup", "attention"]) }),
      folded: event("The reader folds the library's queue group into the strip, or unfolds it", { folded: z.boolean() }),
      detailsOpened: event("The reader opens the progress of the video the queue is making"),
      keysLinkFollowed: event("The reader follows the queue's link to add an API key", { from: QueueControl }),
      clearAsked: event("The reader asks to clear the queue, before confirming"),
      cleared: event("The reader clears the queue, and how many waiting videos went", {
        removed: z.number().int().nonnegative(),
      }),
      clearKept: event("The reader keeps the queue after asking to clear it"),
      doneDismissed: event("The reader dismisses the strip saying the queue is done"),
    },
    item: {
      removed: event("The reader takes one waiting video out of the queue"),
      retried: event("The reader tries a video that could not be made again", { problem: QueuedCaptureProblem }),
      dismissed: event("The reader dismisses a video that was skipped or could not be made", { problem: QueuedCaptureProblem }),
      madeNow: event("The reader has one video waiting on its playlist's pace made next", { pace: PlaylistPace }),
    },
    choose: {
      started: event("The reader starts choosing waiting videos to make now or remove"),
      cancelled: event("The reader stops choosing without doing anything with the videos chosen"),
      madeNow: event("The reader has the waiting videos they chose made next, and how many", {
        videos: z.number().int().positive(),
      }),
      removed: event("The reader takes the waiting videos they chose out of the queue, and how many", {
        videos: z.number().int().positive(),
      }),
    },
  },
  feeds: {
    preview: {
      followed: event(
        "The reader follows a podcast, YouTube channel or blog from its preview, with or without its latest entries; the counts are the app's",
        {
          plan: Plan,
          from: FeedFollowEntryPoint,
          kind: FeedKind,
          backfill: z.boolean(),
          queued: z.number().int().nonnegative(),
          pace: PlaylistPace,
          paceIsDefault: z.boolean(),
          order: FeedOrder,
        },
      ),
      closed: event("The reader closes a feed's preview without following it", { plan: Plan, from: FeedFollowEntryPoint }),
      refused: event("A pasted link couldn't be followed, and the reader was told why", {
        plan: Plan,
        from: FeedFollowEntryPoint,
        reason: FeedFollowRefusal,
      }),
    },
    settings: {
      paceChanged: event("The reader changes a followed feed's pace, and how many of its entries were waiting then", {
        plan: Plan,
        kind: FeedKind,
        pace: PlaylistPace,
        waiting: z.number().int().nonnegative(),
      }),
      orderChanged: event("The reader changes the order a followed feed is made in", { plan: Plan, kind: FeedKind, order: FeedOrder }),
      unfollowed: event("The reader unfollows a feed, and how many of its waiting entries went with it", {
        plan: Plan,
        kind: FeedKind,
        waitingRemoved: z.number().int().nonnegative(),
      }),
    },
    fromLine: {
      manageChosen: event("The reader opens Settings › Following from an overview's From line naming a feed", { plan: Plan }),
    },
    check: {
      finished: event(
        "A device's check of the feeds it hadn't checked since opening: how many, what arrived, what the cap of 20 dropped, how many our stored copy answered, how many are gone and how many couldn't be read",
        {
          plan: Plan,
          feeds: z.number().int().positive(),
          arrived: z.number().int().nonnegative(),
          dropped: z.number().int().nonnegative(),
          fromOurCopy: z.number().int().nonnegative(),
          gone: z.number().int().nonnegative(),
          failed: z.number().int().nonnegative(),
        },
      ),
    },
    entry: {
      made: event(
        "A feed's entry becomes an overview: its kind, whether the reader chose it or a pace did, how long it waited, and on which key",
        {
          plan: Plan,
          kind: FeedKind,
          chosen: z.boolean(),
          waitedHours: z.number().int().nonnegative(),
          overviewId: OverviewId,
          // Absent on an overview made before keys were recorded; "own" costs us nothing.
          key: GenerationKey.optional(),
        },
      ),
      failed: event("A feed's entry couldn't be made, and why", { plan: Plan, kind: FeedKind, problem: QueuedCaptureProblem }),
      removed: event("The reader takes a feed's entry out of the queue unmade", { plan: Plan, kind: FeedKind }),
    },
  },
  keptLinks: {
    queue: {
      linkKept: event("The reader keeps a link that can't be made right now, to be made once what it waits for clears", {
        plan: Plan,
        captureSurface: CaptureSurface,
        waitingFor: CaptureWait,
        linkKind: KeptLinkKind.optional(),
      }),
      keptLinkMade: event("A kept link's overview is written: how long it waited, what for, where it was kept and which device made it", {
        plan: Plan,
        captureSurface: CaptureSurface,
        keptFrom: CaptureSurface,
        waitingFor: CaptureWait,
        waitedMinutes: z.number().int().nonnegative(),
        byExtension: z.boolean(),
        linkKind: KeptLinkKind.optional(),
      }),
      keptLinkRemoved: event("The reader takes a kept link out of the queue before it's made", {
        plan: Plan,
        captureSurface: CaptureSurface,
        waitingFor: CaptureWait,
        linkKind: KeptLinkKind.optional(),
      }),
      keptLinkFailed: event("A kept link couldn't be made, and why; the reader can try it again", {
        plan: Plan,
        captureSurface: CaptureSurface,
        problem: QueuedCaptureProblem,
        linkKind: KeptLinkKind.optional(),
      }),
    },
    saved: {
      savedWithoutOverview: event(
        "A link is saved with its transcript but no overview, as the month's overviews are spent; whether it was transcribed and whether it was a kept link",
        {
          plan: Plan,
          captureSurface: CaptureSurface,
          transcribed: z.boolean(),
          fromKeptLink: z.boolean(),
        },
      ),
      overviewMadeLater: event(
        "An item saved without an overview gets its overview: how long it waited, and whether its month had reset or more overviews came the same month",
        {
          plan: Plan,
          captureSurface: CaptureSurface,
          waitedHours: z.number().int().nonnegative(),
          after: z.enum(["reset", "sameMonth"]),
        },
      ),
      saveCapReached: event("A reader at the month's limit meets the wall with no saves left, so Save it for now isn't offered", {
        plan: Plan,
        captureSurface: CaptureSurface,
      }),
    },
  },
  library: {
    filters: {
      topicChosen: event("The reader filters the library to one topic", { topicId: TopicId, from: FilterControl }),
      topicCleared: event("The reader stops filtering the library by topic", { from: FilterControl }),
      noTopicChosen: event("The reader filters the library to the overviews in no topic", { from: FilterControl }),
      kindSwitched: event("The reader adds a kind to the library's filter, or takes one off", {
        kind: z.enum(["video", "article", "post", "podcast", "recipe"]),
        on: z.boolean(),
        from: FilterControl,
      }),
      // A website is only "website": its domain says what the reader reads (docs/architecture/analytics.md).
      sourceSwitched: event("The reader adds a source to the library's filter, or takes one off", {
        source: z.enum(["youtube", "tiktok", "instagram", "facebook", "spotify", "applePodcasts", "website"]),
        on: z.boolean(),
        from: FilterControl,
      }),
      addedChosen: event("The reader filters the library by when overviews were saved, or back to any time", {
        added: z.enum(["any", "today", "7d", "30d", "3m", "6m"]),
        from: FilterControl,
      }),
      noveltySwitched: event("The reader adds a verdict's novelty to the library's filter, or takes one off", {
        novelty: Novelty,
        on: z.boolean(),
        from: FilterControl,
      }),
      statusChosen: event("The reader filters the library by read or unread, or back to all", {
        status: z.enum(["all", "read", "unread"]),
        from: FilterControl,
      }),
      favouriteSwitched: event("The reader turns the favourites filter on or off", { on: z.boolean(), from: FilterControl }),
      dubiousSwitched: event("The reader turns the dubious-claims filter on or off", { on: z.boolean(), from: FilterControl }),
      // Never which tag: a tag is the reader's own word (docs/architecture/analytics.md).
      tagChosen: event("The reader adds a tag to the library's filter", { from: FilterControl }),
      tagCleared: event("The reader takes a tag off the library's filter", { from: FilterControl }),
      allTagsShown: event("The reader shows or hides the tags past the first few", { shown: z.boolean() }),
      allCleared: event("The reader shows every overview, clearing every library filter at once", {
        applied: z.number().int().nonnegative(),
      }),
      allTopicsShown: event("The reader shows or hides the topics past the first few", { shown: z.boolean() }),
      moreShown: event("The reader shows or hides the rail's further filters", { shown: z.boolean() }),
    },
    view: {
      reset: event("The reader resets the library to the default view", { applied: z.number().int().nonnegative() }),
    },
    caughtUp: {
      allShown: event("The reader with nothing unread asks to see every overview"),
    },
    // Counts only: never a tag's name (docs/architecture/analytics.md).
    manageTags: {
      opened: event("The reader opens Manage tags from the rail"),
      closed: event("The reader closes Manage tags"),
      merged: event("The reader merges tags into one, with how many tags and how many overviews it changed", {
        tags: z.number().int().positive(),
        overviews: z.number().int().nonnegative(),
      }),
      renamed: event("The reader renames a tag, onto a tag that exists or not, and how many overviews it changed", {
        intoExisting: z.boolean(),
        overviews: z.number().int().nonnegative(),
      }),
      deleted: event("The reader deletes tags, with how many tags and how many overviews it changed", {
        tags: z.number().int().positive(),
        overviews: z.number().int().nonnegative(),
      }),
      undone: event("The reader undoes the last change in Manage tags"),
    },
    // Counts only: never a topic's name or description (docs/features/topic-filing.md, "Managing topics").
    manageTopics: {
      opened: event("The reader opens Manage topics, and from where", { from: ManageTopicsFrom, plan: Plan }),
      closed: event("The reader closes Manage topics", { plan: Plan }),
      renamed: event("The reader saves a topic's name or description, and what happened to the description", {
        nameChanged: z.boolean(),
        description: z.enum(["changed", "cleared", "left"]),
        plan: Plan,
      }),
      merged: event(
        "The reader merges topics into one, with how many topics and overviews, and whether the kept name or description was edited",
        {
          topics: z.number().int().positive(),
          overviews: z.number().int().nonnegative(),
          newName: z.boolean(),
          descriptionEdited: z.boolean(),
          plan: Plan,
        },
      ),
      undone: event("The reader undoes a merge, from the dialog's notice or the toast after it closed", {
        from: z.enum(["notice", "toast"]),
        plan: Plan,
      }),
      deleteAsked: event("The reader asks to delete topics, before confirming", {
        topics: z.number().int().positive(),
        overviews: z.number().int().nonnegative(),
        plan: Plan,
      }),
      deleted: event("The reader confirms deleting topics, with how many overviews they were on and how many have no topic now", {
        topics: z.number().int().positive(),
        overviews: z.number().int().nonnegative(),
        unsorted: z.number().int().nonnegative(),
        plan: Plan,
      }),
      deleteKept: event("The reader keeps the topics after asking to delete them", { topics: z.number().int().positive(), plan: Plan }),
    },
    // Counts only: never which overviews (OV-168, "OV-168 5" 168az).
    selection: {
      started: event("The reader starts selecting overviews in the library or a project"),
      stopped: event("Selecting ends, with how many were selected: the reader stopped it, or an action finished it (OV-317)", {
        selected: z.number().int().nonnegative(),
        reason: z.enum(["reader", "acted"]),
      }),
      acted: event("The reader acts on the overviews they selected, from the bar", {
        action: SelectionAction,
        overviews: z.number().int().positive(),
      }),
      failed: event("Some of the writes an action on the selected overviews made failed, and the toast said so (OV-317)", {
        action: SelectionAction,
        failed: z.number().int().positive(),
        writes: z.number().int().positive(),
      }),
      topicChanged: event("The reader gives a topic to every selected overview, or takes it from them", {
        topicId: TopicId,
        given: z.boolean(),
        overviews: z.number().int().positive(),
      }),
      deleted: event("The reader confirms deleting the overviews they selected", { overviews: z.number().int().positive() }),
      deleteKept: event("The reader keeps the overviews they selected after asking to delete them"),
    },
    filterSheet: {
      opened: event("The reader opens the filter sheet on a narrow screen"),
      closed: event("The reader closes the filter sheet on a narrow screen"),
    },
    search: {
      searched: event("The reader searches the library, counted once they stop typing; never the words", {
        results: z.number().int().nonnegative(),
      }),
      meaningMatched: event(
        "A library search came back from matching by meaning: how many overviews it added that no word matched, and whether meaning was available; never the words",
        {
          meaningOnly: z.number().int().nonnegative(),
          available: z.boolean(),
        },
      ),
      transcriptMatched: event(
        "A library search came back from the reader's transcripts: how many overviews it added because their words were said, not written, and whether the search failed; never the words",
        {
          transcriptOnly: z.number().int().nonnegative(),
          failed: z.boolean(),
        },
      ),
      cleared: event("The reader clears the library search"),
    },
    sourcePage: {
      rowLinkFollowed: event("The reader follows a row's site name to the page of everything saved from that site"),
      left: event("The reader leaves a source's page for every overview by its way back"),
      siteOpened: event("The reader follows a source's page out to the site itself"),
    },
    sortPill: {
      opened: event("The reader opens the library's sort menu"),
      orderChosen: event("The reader picks an order for the library: what it sorts by, which way, and how it is grouped", {
        field: z.enum(["added", "published", "updated", "title"]),
        direction: z.enum(["desc", "asc"]),
        group: z.enum(["none", "day", "week", "month", "letter"]),
      }),
    },
    overviewCard: {
      opened: event("The reader opens an overview from its library row; `said` is the moment a transcript match showed", {
        overviewId: OverviewId,
        from: z.enum(["title", "thumbnail", "said"]),
        rowLayout: LibraryRowLayout.optional(),
        plan: Plan.optional(),
      }),
      readSwitched: event("The reader marks a library row read or unread, to the state chosen", {
        overviewId: OverviewId,
        read: z.boolean(),
        rowLayout: LibraryRowLayout.optional(),
        plan: Plan.optional(),
      }),
      favouriteSwitched: event("The reader favourites or unfavourites a library row, to the state chosen", {
        overviewId: OverviewId,
        favourite: z.boolean(),
        rowLayout: LibraryRowLayout.optional(),
        plan: Plan.optional(),
      }),
      listenPressed: event("The reader presses Listen on a library row, to the state chosen", {
        overviewId: OverviewId,
        listening: z.boolean(),
        rowLayout: LibraryRowLayout.optional(),
        plan: Plan.optional(),
      }),
      imageFailed: event("A library row's image failed to load and its name tile or nothing showed instead, once per overview a session", {
        kind: z.enum(["youtube", "web", "podcast", "tiktok", "instagram", "facebook"]),
        rowLayout: LibraryRowLayout,
        plan: Plan,
      }),
    },
    unreadableCard: {
      opened: event("The reader opens an overview the app couldn't read from its library row"),
    },
    newTopicDialog: {
      opened: event("The reader opens the new topic dialog from the library"),
      overviewPicked: event("The reader ticks or unticks an unsorted overview to file under the new topic", {
        overviewId: OverviewId,
        picked: z.boolean(),
      }),
      created: event("The reader creates a topic from the library; never its name", {
        topicId: TopicId,
        filed: z.number().int().nonnegative(),
      }),
      cancelled: event("The reader closes the new topic dialog without creating one"),
    },
  },
  // Ids and counts only: never a project's name or what it's for (docs/features/projects.md, "Measures").
  projects: {
    index: {
      projectOpened: event("The reader opens a project from the page of every project", { projectId: ProjectId, archived: z.boolean() }),
      archivedShown: event("The reader shows or hides the archived projects on the page of every project", { shown: z.boolean() }),
    },
    page: {
      markdownCopied: event("The reader copies a project as Markdown, with how many overviews it holds", {
        projectId: ProjectId,
        overviews: z.number().int().nonnegative(),
      }),
      renamed: event("The reader renames a project", { projectId: ProjectId }),
      purposeEdited: event("The reader saves what a project is for, and whether an assistant had written what it replaced", {
        projectId: ProjectId,
        replacedAssistants: z.boolean(),
        cleared: z.boolean(),
      }),
      archived: event("The reader archives a project, from its menu or the quiet line on a project left alone", {
        projectId: ProjectId,
        from: z.enum(["menu", "nudge"]),
      }),
      restored: event("The reader restores an archived project", { projectId: ProjectId, from: z.enum(["page", "index"]) }),
      nudgeKept: event("The reader keeps a project the page asked about after it was left alone", { projectId: ProjectId }),
      deleteAsked: event("The reader asks to delete a project, before confirming", { projectId: ProjectId }),
      deleted: event("The reader deletes a project, with how many overviews it held", {
        projectId: ProjectId,
        overviews: z.number().int().nonnegative(),
      }),
      deleteKept: event("The reader keeps a project after asking to delete it", { projectId: ProjectId }),
      promptCopied: event("The reader copies the prompt an empty project offers to give their assistant", { projectId: ProjectId }),
    },
    membership: {
      added: event("The reader puts an overview in a project", {
        projectId: ProjectId,
        overviewId: OverviewId,
        from: z.enum(["picker", "newProject", "selection", "suggestion"]),
      }),
      // The measure: how often the reader takes out what an assistant put in.
      removed: event("The reader takes an overview out of a project, and whether they or an assistant had put it there", {
        projectId: ProjectId,
        overviewId: OverviewId,
        addedBy: z.enum(["reader", "assistant", "filing"]),
        from: z.enum(["row", "picker", "selection"]),
      }),
    },
    // Counts only: how many were offered and taken, never which overviews or the project's words (OV-318).
    suggestions: {
      shown: event("A project's page offers saved overviews that might fit it, with how many and whether the project was empty", {
        projectId: ProjectId,
        count: z.number().int().positive(),
        empty: z.boolean(),
      }),
      opened: event("The reader opens the overviews that might fit a project from the line in its head", {
        projectId: ProjectId,
        count: z.number().int().positive(),
      }),
      added: event("The reader adds overviews that might fit a project, one by one or all at once, and whether the project was empty", {
        projectId: ProjectId,
        count: z.number().int().positive(),
        how: z.enum(["one", "all"]),
        empty: z.boolean(),
      }),
      turnedDown: event("The reader says an overview offered is not for a project, and whether the project was empty", {
        projectId: ProjectId,
        empty: z.boolean(),
      }),
      undone: event("The reader undoes adding an overview offered, or saying it is not for the project", {
        projectId: ProjectId,
        action: z.enum(["add", "turnDown"]),
        count: z.number().int().positive(),
      }),
      overviewOpened: event("The reader opens an overview offered on a project's page", { projectId: ProjectId }),
    },
    picker: {
      opened: event("The reader opens the list of projects to put an overview in", {
        overviewId: OverviewId,
        from: z.enum(["menu", "line"]),
      }),
      closed: event("The reader closes the list of projects to put an overview in"),
    },
    newProjectDialog: {
      opened: event("The reader opens the new project dialog", { from: z.enum(["sidebar", "index", "picker", "selection"]) }),
      created: event("The reader makes a project, and whether they said what it's for", {
        projectId: ProjectId,
        from: z.enum(["sidebar", "index", "picker", "selection"]),
        hasPurpose: z.boolean(),
      }),
      cancelled: event("The reader closes the new project dialog without making one"),
    },
    overviewLine: {
      projectOpened: event("The reader opens a project from the line under an overview's byline", { projectId: ProjectId }),
    },
  },
  // docs/features/chats.md, "The Ask page (OV-354, pages 3 and 4)".
  ask: {
    page: {
      opened: event("The reader opens the Ask page, from the top bar or a project's page, and over what", {
        from: z.enum(["topBar", "project"]),
        scope: AskScope,
      }),
    },
    chat: {
      asked: event(
        "The reader asks on the Ask page, over what, whether they typed it or chose a starter, whether it starts a new conversation, and how many overviews, projects and topics it newly pins and sets aside",
        {
          scope: AskScope,
          from: z.enum(["typed", "starter"]),
          newConversation: z.boolean(),
          pinnedOverviews: z.number().int().nonnegative(),
          pinnedProjects: z.number().int().nonnegative(),
          pinnedTopics: z.number().int().nonnegative().optional(),
          setAside: z.number().int().nonnegative(),
          answersFrom: ChatAnswerSources.optional(),
          plan: Plan.optional(),
        },
      ),
      answersFromChanged: event("The reader changes where Ask answers come from, over what, from what to what (OV-315)", {
        scope: AskScope,
        from: ChatAnswerSources,
        to: ChatAnswerSources,
        plan: Plan.optional(),
      }),
      picked: event("An Ask question chose what to read, with how many overviews and how many it looked across, counted by code", {
        scope: AskScope,
        overviews: z.number().int().nonnegative(),
        lookedAcross: z.number().int().nonnegative().optional(),
      }),
      answered: event("An Ask answer settled, with how many sections and how many overviews it cited, counted by code", {
        scope: AskScope,
        sections: z.number().int().nonnegative(),
        overviewCitations: z.number().int().nonnegative(),
        answersFrom: ChatAnswerSources.optional(),
        webCitations: z.number().int().nonnegative().optional(),
        webUnavailable: z.boolean().optional(),
        plan: Plan.optional(),
      }),
      answerFailed: event("An Ask answer failed while it was being written, so nothing was stored or counted", {
        scope: AskScope,
        answersFrom: ChatAnswerSources.optional(),
      }),
      waited: event("An Ask question was turned away by a wait, and which", { scope: AskScope, wait: ChatWait }),
      stopped: event("The reader stops an Ask answer while it is being written; it isn't stored or counted", { scope: AskScope }),
      answerCopied: event("The reader copies an Ask answer", { scope: AskScope }),
      sourcesMenuOpened: event("The reader opens an Ask answer's Sources menu, with how many sources it lists", {
        scope: AskScope,
        sources: z.number().int().nonnegative(),
      }),
      readOpened: event("The reader opens the line naming the overviews an Ask answer read", { scope: AskScope }),
      webPagesOpened: event("The reader opens the line naming the web pages an Ask answer read (OV-315)", { scope: AskScope }),
      webFollowed: event("The reader follows a web page an Ask answer cited (OV-315)", { scope: AskScope }),
      sourcePinned: event('The reader pins an overview, a project or a topic with "@" on the Ask page', {
        scope: AskScope,
        kind: z.enum(["overview", "project", "topic"]),
        plan: Plan.optional(),
      }),
      sourceRemoved: event("The reader removes a source from the next Ask question, or clears them all", {
        scope: AskScope,
        all: z.boolean(),
      }),
      overviewFollowed: event("The reader follows an overview an Ask answer cited or read", { scope: AskScope }),
      plansFollowed: event("The reader follows a spent month's wait, or the meter's warning, on the Ask page to Settings › Plan", {
        scope: AskScope,
      }),
      meterShown: event("The chat meter first shows a state on the Ask page, once per state while it is open (OV-376)", {
        scope: AskScope,
        state: ChatMeterState,
        plan: Plan,
      }),
    },
    // docs/features/suggested-questions.md, "Slice 3: on the Ask page".
    questions: {
      shown: event("A set of three questions shows under the Ask field, with how many of them were written for the reader", {
        plan: Plan,
        scope: AskScope,
        custom: z.number().int().nonnegative(),
      }),
      differentPressed: event("The reader presses Different questions on the Ask page for the next three", {
        plan: Plan,
        scope: AskScope,
      }),
    },
    question: {
      asked: event("The reader asks one of the questions under the Ask field, and whether it was written for them", {
        plan: Plan,
        scope: AskScope,
        kind: AskQuestionKind,
      }),
      dismissed: event("The reader hides a question written for them on the Ask page", { plan: Plan, scope: AskScope }),
      markedGlad: event("The reader marks a question written for them a good question, or takes the mark off", {
        plan: Plan,
        scope: AskScope,
        glad: z.boolean(),
      }),
      markedObvious: event("The reader says a question written for them is not useful", { plan: Plan, scope: AskScope }),
      undone: event("The reader undoes hiding a question, or saying it is not useful, before it was written", {
        plan: Plan,
        scope: AskScope,
        action: AskQuestionRemoval,
      }),
      chipOpened: event("The reader opens one of the two overviews a question written for them draws on", {
        plan: Plan,
        scope: AskScope,
      }),
    },
    drawer: {
      opened: event("The reader opens the Ask page's drawer of conversations"),
      newChat: event("The reader starts a new chat from the Ask page's drawer"),
      conversationOpened: event("The reader opens an earlier conversation from the drawer; an overview's opens on that overview", {
        scope: AskDrawerScope,
      }),
      conversationDeleted: event("The reader deletes a conversation from the drawer", { scope: AskDrawerScope }),
      deleteUndone: event("The reader undoes deleting a conversation from the drawer", { scope: AskDrawerScope }),
      searched: event("The reader searches the drawer's conversations, counted once they stop typing; never the words", {
        matches: z.number().int().nonnegative(),
      }),
    },
  },
  sharedPage: {
    ...overviewPageEvents,
    page: {
      opened: event("Someone opens a shared overview's link, or a link that has been stopped", { stopped: z.boolean() }),
    },
    actions: {
      saveChosen: event("Someone reading a shared overview chooses to save it to their own overviews"),
      openChosen: event("A signed-in reader whose account already holds a shared overview opens it in their own overviews"),
      watchOnYouTubeChosen: event("Someone reading a shared overview opens the video on YouTube"),
    },
    header: {
      homeChosen: event("Someone on a shared overview follows the wordmark to the app's home"),
      signInChosen: event("Someone on a shared overview chooses Sign in from the header"),
      makeChosen: event("Someone on a shared overview chooses Make an overview from the header"),
      libraryChosen: event("A signed-in reader on a shared overview chooses Your overviews from the header"),
    },
    makeYourOwn: {
      linkEntered: event("Someone on a shared overview types or pastes a video link to make their own; never the link", {
        recognised: z.boolean(),
      }),
      submitted: event("Someone on a shared overview asks to make an overview of a video they pasted", {
        recognised: z.boolean(),
      }),
      signInChosen: event("Someone on a shared overview chooses Sign in beside making their own"),
    },
    gone: {
      makeChosen: event("Someone on a stopped or unknown shared link chooses to make an overview of their own"),
    },
  },
  mcp: {
    consentScreen: {
      shown: event("An assistant's request to connect over MCP is shown on the consent screen"),
      approved: event("The reader approves an assistant's request to connect"),
      declined: event("The reader declines an assistant's request to connect", { plan: Plan }),
      sessionRetried: event("The reader tries checking their account again on the consent screen"),
    },
    settingsConnections: {
      revoked: event("The reader revokes an assistant's access in Settings › Connections"),
      revokeAsked: event("The reader asks to revoke an assistant's access, before confirming"),
      revokeKept: event("The reader keeps an assistant's access after asking to revoke it"),
      addressCopied: event("The reader copies the connector address to give their assistant"),
      assistantChosen: event("The reader says which assistant they use in Settings › Connections, which shows only its steps", {
        assistant: ChosenAssistant,
      }),
      questionsPlaceChosen: event(
        "The reader chooses in Settings › Connections whether questions to ask next are answered here or open their assistant",
        {
          here: z.boolean(),
        },
      ),
      fieldCopied: event("The reader copies one of the values ChatGPT's connector form asks for; never anything they typed", {
        field: z.enum(["name", "description", "address"]),
      }),
      iconDownloaded: event("The reader downloads the icon ChatGPT's connector form asks for"),
      signInChosen: event("The reader follows Sign in from Settings › Connections"),
      createAccountChosen: event("The reader follows Create account from Settings › Connections"),
      retried: event("The reader tries loading their connections again"),
    },
  },
  timeSaved: {
    library: {
      breakdownOpened: event("The reader opens the time-saved breakdown from the library's running total"),
      breakdownClosed: event("The reader closes the time-saved breakdown"),
    },
    milestoneCard: {
      dismissed: event("The reader dismisses a time-saved milestone card", { milestone: MilestoneId }),
      dismissalUndone: event("The reader undoes dismissing a time-saved milestone card", { milestone: MilestoneId }),
      lineChosen: event("The reader moves a milestone card to another of its lines, by swiping, the arrow keys or a dot", {
        milestone: MilestoneId,
        by: MilestoneLineControl,
      }),
    },
    firstOverview: {
      dismissed: event("The reader hides the first-overview milestone until their next milestone"),
    },
    settingsMilestones: {
      opened: event("The reader opens Settings › Milestones"),
      milestonePicked: event("The reader picks a reached milestone in Settings › Milestones to see its card again", {
        milestone: MilestoneId,
      }),
      cardsSwitched: event("The reader turns the milestone cards on or off in Settings › Milestones", {
        shown: z.boolean(),
      }),
    },
  },
  // docs/features/feedback.md, "Slice 2: the screens". Never the text.
  chat: {
    readAloud: {
      started: event(
        "The reader starts an answer read aloud: which control, how many sentences, and whether it replayed the device's copy (OV-418)",
        {
          ...READ_ALOUD_PROPS,
          control: z.enum(["top", "bottom"]),
          replay: z.boolean(),
        },
      ),
      paused: event("The reader pauses an answer being read aloud", READ_ALOUD_PROPS),
      resumed: event("The reader resumes a paused answer", READ_ALOUD_PROPS),
      completed: event("An answer read aloud played to its end", READ_ALOUD_PROPS),
      stopped: event("An answer read aloud was dropped before its end: another answer, narration, or leaving", READ_ALOUD_PROPS),
      failed: event("Nothing of an answer could be read aloud, or the voice couldn't be reached", {
        ...READ_ALOUD_PROPS,
        reason: z.enum(["nothing", "transport"]),
      }),
      sentenceChosen: event(
        "The reader taps a sentence of the answer being read to move the audio there, whether its audio had arrived, and whether playback was paused (OV-428)",
        { plan: Plan, scope: ReadAloudScope, arrived: z.boolean(), paused: z.boolean() },
      ),
      refused: event("Reading an answer aloud was refused because the month's or day's chat was spent", {
        plan: Plan,
        scope: ReadAloudScope,
        quota: z.enum(["month", "day"]),
      }),
    },
  },
  article: {
    text: {
      stored: event("A new article overview keeps the page's text as the reader's own copy: its size, never the words or the page", {
        plan: Plan,
        characters: z.number().int().nonnegative(),
        paragraphs: z.number().int().positive(),
      }),
      missing: event("A new article overview was made but its text wasn't kept: it didn't fit the record, or saving it failed", {
        plan: Plan,
        reason: ArticleTextMissing,
      }),
    },
  },
  feedback: {
    box: {
      opened: event("The reader opens the feedback box, from the account menu or an overview's menu", {
        plan: Plan,
        from: z.enum(["accountMenu", "overviewMenu"]),
      }),
      sent: event("The reader's feedback is stored: its kind, and whether it was about an overview", {
        plan: Plan,
        kind: z.enum([...FeedbackKind.options, "none"]),
        fromOverview: z.boolean(),
      }),
      failed: event("The reader's feedback didn't send: offline, the server, or 20 in an hour", {
        plan: Plan,
        reason: z.enum(["offline", "server", "tooMany"]),
      }),
      closed: event("The reader closes the feedback box without sending, and whether a draft was kept", {
        plan: Plan,
        draftKept: z.boolean(),
      }),
    },
  },
} as const satisfies AnalyticsCatalogueShape;

export type AnalyticsCatalogue = typeof analyticsEvents;

export type AnalyticsEventName = {
  [Feature in keyof AnalyticsCatalogue]: {
    [
      Screen in keyof AnalyticsCatalogue[Feature]
    ]: `${Feature & string}.${Screen & string}.${keyof AnalyticsCatalogue[Feature][Screen] & string}`;
  }[keyof AnalyticsCatalogue[Feature]];
}[keyof AnalyticsCatalogue];

type Flatten<T> = { [Key in keyof T]: T[Key] };
// An optional prop may be left out, not only passed as undefined.
export type AnalyticsEventPropsOf<D> =
  D extends AnalyticsEventDefinition<infer P>
    ? Flatten<
        { [Key in keyof P as P[Key] extends z.ZodOptional ? never : Key]: z.infer<P[Key]> } & {
          [Key in keyof P as P[Key] extends z.ZodOptional ? Key : never]?: z.infer<P[Key]>;
        }
      >
    : never;

const flattenCatalogue = (catalogue: AnalyticsCatalogueShape): Map<string, AnalyticsEventDefinition> =>
  new Map(
    Object.entries(catalogue).flatMap(([feature, screens]) =>
      Object.entries(screens).flatMap(([screen, events]) =>
        Object.entries(events).map(([action, definition]) => [`${feature}.${screen}.${action}`, definition] as const),
      ),
    ),
  );

export const analyticsEventDefinitions: ReadonlyMap<string, AnalyticsEventDefinition> = flattenCatalogue(analyticsEvents);

export const isAnalyticsEventName = (name: string): name is AnalyticsEventName => analyticsEventDefinitions.has(name);
