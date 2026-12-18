import { describe, expect, it } from "vitest";
import {
  type ArticleTextStore,
  type StoredArticleText,
  DEFAULT_SETTINGS,
  articleSourceId,
  type ArticleRead,
  type ClaimSummary,
  type Overview,
  type OverviewStore,
  type Settings,
  type StoredTranscript,
  type Topic,
  type TranscriptStore,
  type AboutYou,
  type ClientTimingReport,
  type LearnedItems,
  type PodcastEpisode,
  type TikTokVideo,
  type SocialPost,
  podcastSourceId,
  ProjectId,
  type Capture,
  type SavedCapture,
  OverviewId,
  youTubeSource,
} from "@overview/domain";
import { TranscriptFetchError, TranscriptFetchFailure } from "@overview/transcripts";
import type { PodcastTranscript } from "../../podcasts/api/podcastTranscript.js";
import { TranscriptionFailedError } from "../../podcasts/api/TranscriptionFailedError.js";
import { TranscriptionRefusedError } from "../../podcasts/api/TranscriptionRefusedError.js";
import { NoSpeechError, type GenerationInput } from "@overview/generation";
import {
  makeArticleOverview,
  makeOverview,
  makePodcastOverview,
  makeTikTokOverview,
  makeSocialOverview,
} from "../../overviews/types/OverviewFactory.testHelper.js";
import { makeTopic } from "../../overviews/types/TopicFactory.testHelper.js";
import { InMemoryProjectStore } from "../../projects/types/InMemoryProjectStore.testHelper.js";
import { makeProject } from "../../projects/types/ProjectFactory.testHelper.js";
import type { TranscriptSource } from "../../transcripts/types/TranscriptSource.js";
import { SocialNoWordsError } from "./SocialNoWordsError.js";
import { SocialPostTooShortError } from "./SocialPostTooShortError.js";
import { ArticleAlreadyHeldError } from "./ArticleAlreadyHeldError.js";
import { ArticleReadError } from "./ArticleReadError.js";
import { GenerationCancelledError } from "./GenerationCancelledError.js";
import { SavedWithoutOverview } from "./SavedWithoutOverview.js";
import { SavedSourceNeedsReadingError } from "./SavedSourceNeedsReadingError.js";
import {
  runArticleOverviewGeneration,
  runOverviewGeneration,
  runPodcastOverviewGeneration,
  runTikTokOverviewGeneration,
  runSocialOverviewGeneration,
  runSavedOverviewGeneration,
  type SocialWords,
  type GenerationPipelineDeps,
  type GenerationProgress,
  type TikTokWords,
  type AboutToWrite,
  type ArticleTextKept,
} from "./generationPipeline.js";

const VIDEO = makeOverview().source;

const makeDeps = ({ held = true }: { held?: boolean } = {}) => {
  const topics: Topic[] = [];
  let settings: Settings = DEFAULT_SETTINGS;
  const inputs: GenerationInput[] = [];
  const timings: ClientTimingReport[] = [];
  const library: Overview[] = [];
  const claims: ClaimSummary[] = [];
  const saved: Overview[] = [];
  let clock = 0;
  const stored: StoredTranscript = {
    videoId: VIDEO.id!,
    segments: [{ startMs: 0, endMs: 4_000, text: "Three cuts cover most of a week." }],
    generated: false,
    fetchedAt: new Date().toISOString(),
    video: VIDEO,
  };
  const deps: GenerationPipelineDeps = {
    sources: [],
    transcriptStore: {
      getTranscript: async () => (held ? stored : null),
      saveTranscript: async () => {},
      deleteTranscript: async () => {},
    } satisfies TranscriptStore,
    overviewStore: {
      listTopics: async () => [...topics],
      listClaims: async () => [...claims],
      listOverviews: async () => [...library],
      getOverview: async (id: OverviewId) => library.find((overview) => overview.id === id) ?? null,
      saveOverview: async (overview: Overview) => {
        saved.push(overview);
      },
    } as unknown as OverviewStore,
    settingsStore: { get: async () => settings },
    makeOverview: async (input, { id }) => {
      inputs.push(input as GenerationInput);
      clock += 41_000;
      return makeOverview({ id });
    },
    timed: (timing) => timings.push(timing),
    now: () => clock,
  };
  const rung = (tier: TranscriptSource["tier"], answer: "answers" | "no-answer" | "throws", ms: number): TranscriptSource => ({
    tier,
    cost: "free",
    isReady: async () => true,
    resolve: async () => {
      clock += ms;
      if (answer === "throws") {
        throw new Error("Simulated: the rung failed");
      }
      return answer === "no-answer" ? null : { video: VIDEO, transcript: stored.segments, generated: false };
    },
  });
  return {
    deps,
    inputs,
    timings,
    saved,
    rung,
    hold: (overview: Overview) => {
      library.push(overview);
      claims.push({ overviewId: overview.id, title: overview.source.title, claim: overview.coreClaim });
    },
    tick: (ms: number) => (clock += ms),
    addTopic: (topic: Topic) => topics.push(topic),
    setAboutYou: (aboutYou: AboutYou) => (settings = { ...settings, aboutYou }),
    setLearned: (learned: LearnedItems) => (settings = { ...settings, learned }),
  };
};

describe("runOverviewGeneration", () => {
  it("writes with a kind already checked, so the writer doesn't check again", async () => {
    const { deps, inputs } = makeDeps();

    await runOverviewGeneration(VIDEO.url, deps, { noteKind: "recipe" });

    expect(inputs[0]).toHaveProperty("noteKind", "recipe");
  });

  it("times each rung asked, the model and the save on its own clock, and reports the whole however it was answered", async () => {
    const { deps, timings, rung } = makeDeps({ held: false });
    const reported: ClientTimingReport[] = [];

    await runOverviewGeneration(
      VIDEO.url,
      { ...deps, sources: [rung("shared-cache", "no-answer", 310), rung("extension", "throws", 1_200), rung("service", "answers", 2_900)] },
      { onTimed: (timing) => reported.push(timing) },
    );

    expect(timings).toEqual([
      {
        name: "captureTimed",
        outcome: "finished",
        steps: [
          { step: "stored", outcome: "no-answer", ms: 0 },
          { step: "shared-cache", outcome: "no-answer", ms: 310 },
          { step: "extension", outcome: "failed", ms: 1_200 },
          { step: "service", outcome: "answered", ms: 2_900 },
          { step: "model", outcome: "answered", ms: 41_000 },
          { step: "save", outcome: "answered", ms: 0 },
        ],
        totalMs: 45_410,
        transcriptCharacters: "Three cuts cover most of a week.".length,
      },
    ]);
    expect(reported).toEqual(timings);
  });

  it("times a capture answered from the store too, since the model is still asked, with no entry for a rung never reached", async () => {
    const { deps, timings, rung } = makeDeps();

    await runOverviewGeneration(VIDEO.url, { ...deps, sources: [rung("shared-cache", "answers", 310)] });

    expect(timings[0]!.steps.map(({ step }) => step)).toEqual(["stored", "model", "save"]);
  });

  it("reports a cancelled capture as such, with the steps it got through", async () => {
    const { deps, timings, inputs } = makeDeps();
    let cancelled = false;

    const run = runOverviewGeneration(VIDEO.url, deps, {
      isCancelled: () => cancelled,
      onProgress: () => {
        cancelled = true;
      },
    });

    await expect(run).rejects.toBeInstanceOf(GenerationCancelledError);
    expect(inputs).toEqual([]);
    expect(timings).toEqual([expect.objectContaining({ outcome: "cancelled", steps: [{ step: "stored", outcome: "answered", ms: 0 }] })]);
  });

  it("reports a failed capture with the step that failed, and no characters when no transcript came", async () => {
    const { deps, timings, rung } = makeDeps({ held: false });

    const run = runOverviewGeneration(VIDEO.url, { ...deps, sources: [rung("service", "throws", 2_900)] });

    await expect(run).rejects.toThrow();
    expect(timings).toEqual([
      expect.objectContaining({
        outcome: "failed",
        transcriptCharacters: 0,
        steps: [
          { step: "stored", outcome: "no-answer", ms: 0 },
          { step: "service", outcome: "failed", ms: 2_900 },
        ],
      }),
    ]);
  });

  it("writes for what was learned and shown as well as the sentence, and leaves out a removed item and one not yet shown", async () => {
    const { deps, inputs, setAboutYou, setLearned } = makeDeps();
    const learnedItem = { source: "From 2 overviews", learnedAt: "2026-11-01T10:00:00.000Z", noticedAt: "2026-11-01T11:00:00.000Z" };
    setAboutYou({ who: ["nurse"], time: [], focus: [] });
    setLearned({
      "building an app": { ...learnedItem, text: "building an app", removedAt: null },
      "saving for a home": { ...learnedItem, text: "saving for a home", removedAt: "2026-11-02T10:00:00.000Z" },
      "running a marathon": { ...learnedItem, text: "running a marathon", noticedAt: null, removedAt: null },
    });

    await runOverviewGeneration(VIDEO.url, deps);

    expect(inputs[0]!.readerContext).toBe("I'm a nurse. Also: building an app.");
  });
});

const ARTICLE_URL = "https://theharbourpost.example/2026/11/bridge-bill-twice";
const READ: ArticleRead = {
  status: "read",
  article: {
    url: ARTICLE_URL,
    title: "The town that pays its bridge bill twice",
    siteName: "The Harbour Post",
    author: null,
    publishedAt: null,
    language: "en",
    imageUrl: null,
    sections: [{ heading: null, anchor: null, text: "The county reused a survey.", links: [] }],
    wordCount: 3200,
    recipe: null,
  },
};

describe("regenerating", () => {
  it("rewrites what the model wrote and keeps what the reader did: the reason, topics, tags, saved date and playlist", async () => {
    const { deps, saved, hold } = makeDeps();
    const previous = makeOverview({
      captureReason: "For the Thursday meeting.",
      topicIds: [makeTopic().id],
      tags: ["my-own-tag"],
      savedAt: "2026-01-02T03:04:05.000Z",
      fromPlaylist: { id: "PLsavedtalks", title: "Saved talks" } as Overview["fromPlaylist"],
      fromFeed: { id: "a".repeat(64), kind: "podcast", title: "The History Show" } as Overview["fromFeed"],
      coreClaim: "The old claim.",
    });
    hold(previous);

    await runOverviewGeneration(VIDEO.url, deps, { overviewId: previous.id, captureReason: () => "For the Thursday meeting." });

    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      id: previous.id,
      captureReason: "For the Thursday meeting.",
      topicIds: previous.topicIds,
      tags: ["my-own-tag"],
      savedAt: "2026-01-02T03:04:05.000Z",
      fromPlaylist: previous.fromPlaylist,
      fromFeed: previous.fromFeed,
    });
    expect(saved[0]!.coreClaim).not.toBe("The old claim.");
  });

  it("never offers the overview's own old claim as one it might be similar to", async () => {
    const { deps, inputs, hold } = makeDeps();
    const previous = makeOverview();
    const other = makeOverview();
    hold(previous);
    hold(other);

    await runOverviewGeneration(VIDEO.url, deps, { overviewId: previous.id });

    expect(inputs[0]!.pastClaims.map((claim) => claim.overviewId)).toEqual([other.id]);
  });

  it("regenerates an unreadable record whole, since there is nothing left to keep", async () => {
    const { deps, saved } = makeDeps();
    const id = makeOverview().id;
    deps.overviewStore.getOverview = async () => {
      throw new Error("Simulated: the record can't be read");
    };

    await runOverviewGeneration(VIDEO.url, deps, { overviewId: id });

    expect(saved.map((overview) => overview.id)).toEqual([id]);
  });

  it("clears the reason when the reader emptied it during the run", async () => {
    const { deps, saved, hold } = makeDeps();
    const previous = makeOverview({ captureReason: "Old reason." });
    hold(previous);

    await runOverviewGeneration(VIDEO.url, deps, { overviewId: previous.id, captureReason: () => "" });

    expect(saved[0]!.captureReason).toBeNull();
  });
});

describe("asking before writing", () => {
  it("writes with an answer saved while it waited, and times the wait as its own step", async () => {
    const { deps, inputs, timings, tick, setAboutYou } = makeDeps();
    const asked: AboutToWrite["kind"][] = [];

    await runOverviewGeneration(VIDEO.url, deps, {
      beforeWriting: async (about) => {
        asked.push(about.kind);
        tick(9_000);
        setAboutYou({ who: ["nurse"], time: [], focus: [] });
        return true;
      },
    });

    expect(asked).toEqual(["video"]);
    expect(inputs[0]!.readerContext).toBe("I'm a nurse.");
    expect(timings[0]!.steps).toContainEqual({ step: "aboutYou", outcome: "answered", ms: 9_000 });
  });

  it("checks a video's kind only when asked to, once, and writes with that kind so the writer doesn't check again", async () => {
    const { deps, inputs, timings } = makeDeps();
    const samples: unknown[] = [];
    const checkKind = async (sample: unknown) => {
      samples.push(sample);
      return "recipe" as const;
    };

    await runOverviewGeneration(VIDEO.url, { ...deps, checkKind }, { beforeWriting: async () => false });
    await runOverviewGeneration(
      VIDEO.url,
      { ...deps, checkKind },
      {
        beforeWriting: async (about) => {
          if (about.kind === "video") {
            await about.noteKind();
            await about.noteKind();
          }
          return false;
        },
      },
    );

    expect(samples).toEqual([expect.objectContaining({ title: VIDEO.title, opening: "Three cuts cover most of a week." })]);
    expect(inputs[0]).not.toHaveProperty("noteKind");
    expect(inputs[1]).toHaveProperty("noteKind", "recipe");
    expect(timings.flatMap(({ steps }) => steps.map(({ step }) => step))).not.toContain("aboutYou");
  });

  it("answers a kind already known without checking, and a failed check as unknown, leaving the writer to check", async () => {
    const { deps, inputs } = makeDeps();
    const kinds: (string | null)[] = [];
    const beforeWriting = async (about: AboutToWrite) => {
      kinds.push(about.kind === "video" ? await about.noteKind() : about.kind);
      return false;
    };
    const failing = async (): Promise<never> => {
      throw new Error("Simulated: the provider is down");
    };

    await runOverviewGeneration(VIDEO.url, { ...deps, checkKind: failing }, { noteKind: "process", beforeWriting });
    await runOverviewGeneration(VIDEO.url, { ...deps, checkKind: failing }, { beforeWriting });

    expect(kinds).toEqual(["process", null]);
    expect(inputs[1]).not.toHaveProperty("noteKind");
  });

  it("writes nothing when the run is stopped while it waits", async () => {
    const { deps, inputs } = makeDeps();
    let cancelled = false;

    const run = runOverviewGeneration(VIDEO.url, deps, {
      isCancelled: () => cancelled,
      beforeWriting: async () => {
        cancelled = true;
        return true;
      },
    });

    await expect(run).rejects.toBeInstanceOf(GenerationCancelledError);
    expect(inputs).toEqual([]);
  });

  it("says whether an article is a recipe, from its read", async () => {
    const asked: AboutToWrite[] = [];
    const deps = {
      overviewStore: {
        listTopics: async () => [],
        listClaims: async () => [],
        listOverviews: async () => [],
        listUnreadable: async () => [],
        getOverview: async () => null,
        saveOverview: async () => {},
      } as unknown as OverviewStore,
      settingsStore: { get: async () => DEFAULT_SETTINGS },
      articleTextStore: { getArticleText: async () => null, saveArticleText: async () => {} },
      makeOverview: (async (_input, { id }) => makeArticleOverview({ id })) satisfies GenerationPipelineDeps["makeOverview"],
    };
    const beforeWriting = async (about: AboutToWrite) => {
      asked.push(about);
      return false;
    };
    await runArticleOverviewGeneration(async () => READ, deps, { beforeWriting });
    await runArticleOverviewGeneration(
      async () => ({ ...READ, article: { ...READ.article, url: `${ARTICLE_URL}-recipe`, recipe: {} as never } }) as ArticleRead,
      deps,
      { beforeWriting },
    );

    expect(asked).toEqual([
      { kind: "article", recipe: false },
      { kind: "article", recipe: true },
    ]);
  });
});

describe("runArticleOverviewGeneration", () => {
  const withLibrary = (held: boolean) => {
    const made: unknown[] = [];
    const overview = makeArticleOverview();
    const store = {
      listTopics: async () => [],
      listClaims: async () => [],
      listUnreadable: async () => [],
      getOverview: async () => null,
      saveOverview: async () => {},
      listOverviews: async () => (held ? [{ ...overview, source: { ...overview.source, id: heldId } }] : []),
    } as unknown as OverviewStore;
    const makeIt: GenerationPipelineDeps["makeOverview"] = async (input, { id }) => {
      made.push(input);
      order.push("overview");
      return makeArticleOverview({ id });
    };
    const kept: StoredArticleText[] = [];
    const order: string[] = [];
    const articleTextStore: ArticleTextStore = {
      getArticleText: async () => null,
      saveArticleText: async (text) => {
        if (failSaving) {
          throw new Error("quota exceeded");
        }
        kept.push(text);
        order.push("text");
      },
    };
    const deps = { overviewStore: store, settingsStore: { get: async () => DEFAULT_SETTINGS }, articleTextStore, makeOverview: makeIt };
    return { deps, made, kept, order };
  };
  let failSaving = false;
  let heldId: string;

  it("hands the article to the keys, and reports its words before writing", async () => {
    heldId = await articleSourceId(ARTICLE_URL);
    const { deps, made } = withLibrary(false);
    const words: number[] = [];

    await runArticleOverviewGeneration(async () => READ, deps, { onArticleRead: (article) => words.push(article.wordCount) });

    expect(words).toEqual([3200]);
    expect(made).toHaveLength(1);
    expect(made[0]).toHaveProperty("article.url", ARTICLE_URL);
    expect(made[0]).not.toHaveProperty("transcript");
  });

  it("makes nothing from a page that couldn't be read", async () => {
    const { deps, made } = withLibrary(false);

    const run = runArticleOverviewGeneration(async () => ({ status: "failed", reason: "paywalled", shownWords: 180 }), deps);

    await expect(run).rejects.toBeInstanceOf(ArticleReadError);
    expect(made).toEqual([]);
  });

  it("stops at an article already held under its canonical address", async () => {
    heldId = await articleSourceId(ARTICLE_URL);
    const { deps, made } = withLibrary(true);

    await expect(runArticleOverviewGeneration(async () => READ, deps)).rejects.toBeInstanceOf(ArticleAlreadyHeldError);
    expect(made).toEqual([]);
  });

  it("keeps the page's text under the article's key before the note is written, so the note's upload finds it", async () => {
    heldId = await articleSourceId(ARTICLE_URL);
    const { deps, kept, order } = withLibrary(false);
    const reported: ArticleTextKept[] = [];

    await runArticleOverviewGeneration(async () => READ, deps, { onArticleText: (text) => reported.push(text) });

    expect(order).toEqual(["text", "overview"]);
    expect(kept).toHaveLength(1);
    expect(kept[0]!.videoId).toBe(`web:${heldId}`);
    expect(kept[0]!.sections[0]!.paragraphs).toEqual([{ number: 0, kind: "paragraph", text: "The county reused a survey." }]);
    expect(reported).toEqual([{ stored: true, characters: 27, paragraphs: 1 }]);
  });

  it("still writes the note when its text can't be kept, and says why", async () => {
    failSaving = true;
    const { deps, made } = withLibrary(false);
    const reported: ArticleTextKept[] = [];

    await runArticleOverviewGeneration(async () => READ, deps, { onArticleText: (text) => reported.push(text) }).finally(() => {
      failSaving = false;
    });

    expect(made).toHaveLength(1);
    expect(reported).toEqual([{ stored: false, reason: "notSaved" }]);
  });

  it("keeps nothing from a page that couldn't be read", async () => {
    const { deps, kept } = withLibrary(false);

    await expect(runArticleOverviewGeneration(async () => ({ status: "failed", reason: "nothing-readable" }), deps)).rejects.toBeInstanceOf(
      ArticleReadError,
    );
    expect(kept).toEqual([]);
  });

  it("replaces the kept text when regenerating, since the page was read again", async () => {
    heldId = await articleSourceId(ARTICLE_URL);
    const { deps, kept } = withLibrary(true);

    await runArticleOverviewGeneration(async () => READ, deps, { overviewId: makeArticleOverview().id as OverviewId });

    expect(kept).toHaveLength(1);
  });

  it("writes over what it holds when regenerating, which is the reader's deliberate act", async () => {
    heldId = await articleSourceId(ARTICLE_URL);
    const { deps, made } = withLibrary(true);

    await runArticleOverviewGeneration(async () => READ, deps, { overviewId: makeArticleOverview().id as OverviewId });

    expect(made).toHaveLength(1);
  });
});

describe("runPodcastOverviewGeneration", () => {
  const episode: PodcastEpisode = {
    feedUrl: "https://feeds.example/diary.xml",
    guid: "episode-guid",
    title: "Why your parents’ decline is a preview",
    showName: "The Diary Of A CEO",
    publishedAt: "2026-11-10T06:00:00.000Z",
    durationSeconds: 6948,
    audioUrl: "https://media.example/episode.mp3",
    pageUrl: null,
    imageUrl: null,
    notes: "This week, ageing.",
    notesKeywords: [],
    transcripts: [],
    chaptersUrl: null,
    linkFrom: "spotify",
  };
  const words = (key: string): PodcastTranscript => ({
    transcript: {
      videoId: key as StoredTranscript["videoId"],
      segments: [{ startMs: 0, endMs: 4_000, text: "Most decline starts a decade early." }],
      generated: true,
      fetchedAt: "2026-11-13T09:00:00.000Z",
    },
    keptForEveryone: true,
  });

  const setUp = (heldIds: string[] = []) => {
    const made: unknown[] = [];
    const kept: StoredTranscript[] = [];
    const store = {
      listTopics: async () => [],
      listClaims: async () => [],
      listUnreadable: async () => [],
      getOverview: async () => null,
      saveOverview: async () => {},
      listOverviews: async () => heldIds.map((id) => makePodcastOverview({ source: { ...makePodcastOverview().source, id: id as never } })),
    } as unknown as OverviewStore;
    const deps = {
      overviewStore: store,
      settingsStore: { get: async () => DEFAULT_SETTINGS },
      transcriptStore: {
        getTranscript: async () => null,
        saveTranscript: async (transcript: StoredTranscript) => {
          kept.push(transcript);
        },
        deleteTranscript: async () => {},
      } satisfies TranscriptStore,
      makeOverview: (async (input, { id }) => {
        made.push(input);
        return makePodcastOverview({ id });
      }) satisfies GenerationPipelineDeps["makeOverview"],
    };
    return { deps, made, kept };
  };

  it("writes the episode as an episode, keeping the link the reader shared without who shared it", async () => {
    const { deps, made, kept } = setUp();
    const key = `podcast:${await podcastSourceId(episode)}`;
    let found: number | null = null;
    await runPodcastOverviewGeneration(
      { episode, sharedFrom: "https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk?si=abc123" },
      async () => words(key),
      deps,
      { onEpisodeWords: (count) => (found = count) },
    );
    expect(found).toBe(6);
    expect(kept[0]?.videoId).toBe(key);
    const input = made[0] as { podcast: { sharedFrom: string; durationMs: number }; video: { channel: string } };
    expect(input.podcast.sharedFrom).toBe("https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk");
    expect(input.podcast.durationMs).toBe(6_948_000);
    expect(input.video.channel).toBe("The Diary Of A CEO");
  });

  it("says writing has started once the words are kept", async () => {
    const { deps } = setUp();
    const key = `podcast:${await podcastSourceId(episode)}`;
    const order: string[] = [];
    const making = deps.makeOverview;
    await runPodcastOverviewGeneration(
      { episode, sharedFrom: "https://open.spotify.com/episode/x" },
      async () => words(key),
      {
        ...deps,
        makeOverview: (async (input, options) => {
          order.push("made");
          return making(input, options);
        }) satisfies GenerationPipelineDeps["makeOverview"],
      },
      {
        onEpisodeWords: () => order.push("words"),
        onWriting: () => order.push("writing"),
      },
    );
    expect(order).toEqual(["words", "writing", "made"]);
  });

  it("makes nothing when no words are found, so nothing is used", async () => {
    const { deps, made } = setUp();
    const none = new TranscriptFetchError("No transcript", { failure: TranscriptFetchFailure.NO_CAPTIONS, sourceId: "podcast" });
    await expect(
      runPodcastOverviewGeneration({ episode, sharedFrom: "https://open.spotify.com/episode/x" }, async () => Promise.reject(none), deps),
    ).rejects.toBe(none);
    expect(made).toHaveLength(0);
  });

  it("opens the overview the library already holds rather than spending another", async () => {
    const { deps, made } = setUp([await podcastSourceId(episode)]);
    await expect(
      runPodcastOverviewGeneration({ episode, sharedFrom: "https://open.spotify.com/episode/x" }, async () => words("k"), deps),
    ).rejects.toBeInstanceOf(ArticleAlreadyHeldError);
    expect(made).toHaveLength(0);
  });
});

describe("filing into projects", () => {
  const kitchen = makeProject();
  const launch = makeProject({ id: ProjectId.parse("5c0f1b7e-2a4d-4c3e-8f61-9b2d7e4a1c30"), name: "Launch", purpose: null });
  const shed = makeProject({
    id: ProjectId.parse("1e9a4c2b-7d3f-4a51-9c8e-6f0b2d5a7e14"),
    name: "Old shed",
    archivedAt: "2026-11-15T09:00:00.000Z",
  });

  const filingDeps = async (settings: Partial<Settings> = {}) => {
    const { deps, inputs, saved, hold } = makeDeps();
    const projectStore = new InMemoryProjectStore();
    for (const project of [kitchen, launch, shed]) {
      await projectStore.createProject(project);
    }
    let counted: number | undefined;
    const filing: GenerationPipelineDeps = {
      ...deps,
      settingsStore: { get: async () => ({ ...DEFAULT_SETTINGS, ...settings }) },
      projectStore,
      makeOverview: async (input, meta) => {
        inputs.push(input as GenerationInput);
        meta.onProjectsFiled?.(input.existingProjects.filter((project) => project.name === "Kitchen renovation").map(({ id }) => id));
        return makeOverview({ id: meta.id });
      },
    };
    const options = { onProjectsFiled: (count: number) => (counted = count) };
    return { deps: filing, inputs, saved, hold, projectStore, options, counted: () => counted };
  };

  it("offers the active projects by name and purpose only, and files the new overview into those matched, as filing", async () => {
    const { deps, inputs, saved, projectStore, options, counted } = await filingDeps();

    await runOverviewGeneration(VIDEO.url, deps, options);

    expect(inputs[0]!.existingProjects).toEqual([
      { id: kitchen.id, name: kitchen.name, purpose: kitchen.purpose },
      { id: launch.id, name: "Launch", purpose: null },
    ]);
    const members = await projectStore.listMembers();
    expect(members.map(({ projectId, overviewId, addedBy }) => ({ projectId, overviewId, addedBy }))).toEqual([
      { projectId: kitchen.id, overviewId: saved[0]!.id, addedBy: { by: "filing" } },
    ]);
    expect(counted()).toBe(1);
  });

  it("switched off, sends no projects and files nothing", async () => {
    const { deps, inputs, projectStore, options, counted } = await filingDeps({ fileIntoProjects: false });

    await runOverviewGeneration(VIDEO.url, deps, options);

    expect(inputs[0]!.existingProjects).toEqual([]);
    expect(await projectStore.listMembers()).toEqual([]);
    expect(counted()).toBeUndefined();
  });

  it("never files a regeneration, which keeps where the reader filed it", async () => {
    const { deps, inputs, hold, projectStore, options } = await filingDeps();
    const previous = makeOverview();
    hold(previous);

    await runOverviewGeneration(VIDEO.url, deps, { ...options, overviewId: previous.id });

    expect(inputs[0]!.existingProjects).toEqual([]);
    expect(await projectStore.listMembers()).toEqual([]);
  });
});

describe("runTikTokOverviewGeneration", () => {
  const clip: TikTokVideo = {
    id: "7301234567890123456",
    url: "https://www.tiktok.com/@kitchenwithada/video/7301234567890123456",
    handle: "kitchenwithada",
    authorName: "Kitchen with Ada",
    description: "The one-pan jollof I make every Sunday #jollof",
    durationSeconds: 42,
    coverUrl: null,
    postedAt: null,
    captions: [{ language: "eng-US", source: "ASR" }],
  };
  const words: TikTokWords = {
    transcript: {
      videoId: "tiktok:7301234567890123456" as StoredTranscript["videoId"],
      segments: [{ startMs: 0, endMs: 4_000, text: "Fry the base until the oil floats." }],
      generated: true,
      fetchedAt: "2026-11-22T09:00:00.000Z",
    },
    source: "tiktok-vendor",
  };

  const setUp = (held: Overview[] = []) => {
    const made: unknown[] = [];
    const kept: StoredTranscript[] = [];
    const store = {
      listTopics: async () => [],
      listClaims: async () => [],
      listUnreadable: async () => [],
      getOverview: async () => null,
      saveOverview: async () => {},
      listOverviews: async () => held,
    } as unknown as OverviewStore;
    const deps = {
      overviewStore: store,
      settingsStore: { get: async () => DEFAULT_SETTINGS },
      transcriptStore: {
        getTranscript: async () => null,
        saveTranscript: async (transcript: StoredTranscript) => {
          kept.push(transcript);
        },
        deleteTranscript: async () => {},
      } satisfies TranscriptStore,
      makeOverview: (async (input, { id }) => {
        made.push(input);
        return makeTikTokOverview({ id });
      }) satisfies GenerationPipelineDeps["makeOverview"],
    };
    return { deps, made, kept };
  };

  it("keeps the words under the TikTok's key and writes it as a TikTok, saying where the words came from", async () => {
    const { deps, made, kept } = setUp();
    let progress: GenerationProgress | null = null;
    await runTikTokOverviewGeneration(clip, async () => words, deps, { onProgress: (reported) => (progress = reported) });
    expect(kept[0]?.videoId).toBe("tiktok:7301234567890123456");
    const input = made[0] as { tiktok: { id: string; title: string }; video: { channel: string; description: string } };
    expect(input.tiktok.id).toBe("7301234567890123456");
    expect(input.video.channel).toBe("Kitchen with Ada");
    expect(input.video.description).toBe("The one-pan jollof I make every Sunday #jollof");
    expect(progress).toMatchObject({ transcriptWords: 7, transcriptSource: "tiktok-vendor" });
  });

  it("refuses a TikTok already in the library before asking for its words", async () => {
    const { deps, made } = setUp([makeTikTokOverview()]);
    let asked = false;
    await expect(
      runTikTokOverviewGeneration(
        clip,
        async () => {
          asked = true;
          return words;
        },
        deps,
      ),
    ).rejects.toBeInstanceOf(ArticleAlreadyHeldError);
    expect(asked).toBe(false);
    expect(made).toHaveLength(0);
  });

  const captioned: TikTokVideo = {
    ...clip,
    description: `Sunday jollof, step by step\n\n${"Fry the tomato base until the oil floats on top. ".repeat(6)}Rest it covered for ten minutes.`,
  };
  const heardNothing = async (): Promise<TikTokWords> => {
    throw new TranscriptionFailedError("no-speech", "tiktok");
  };
  const sung: TikTokWords = { ...words, transcript: { ...words.transcript, musicSegments: [0] } };

  it("writes a TikTok with no usable words from a caption that carries it, read as a post and kept a TikTok", async () => {
    for (const findWords of [async () => null, heardNothing, async () => sung]) {
      const { deps, made } = setUp();
      await runTikTokOverviewGeneration(captioned, findWords, deps);
      const input = made[0] as { social: { kind: string }; article: { siteName: string; sections: { text: string }[] }; video?: unknown };
      expect(input.social.kind).toBe("tiktok");
      expect(input.article.siteName).toBe("TikTok");
      expect(input.article.sections[0]?.text.endsWith("Rest it covered for ten minutes.")).toBe(true);
      expect(input.video).toBeUndefined();
    }
  });

  it("writes from the caption when the kind check hears only music, and when transcribing is refused", async () => {
    const { deps, made } = setUp();
    const makeOverview: GenerationPipelineDeps["makeOverview"] = async (input, meta) => {
      made.push(input);
      if ("video" in input) {
        throw new NoSpeechError("nothing-to-summarise");
      }
      return deps.makeOverview(input, meta);
    };
    await runTikTokOverviewGeneration(captioned, async () => words, { ...deps, makeOverview });
    expect(made[made.length - 1]).toHaveProperty("article");
    const refused = setUp();
    await runTikTokOverviewGeneration(
      captioned,
      async () => {
        throw new TranscriptionRefusedError("not-enough", 42);
      },
      refused.deps,
    );
    expect(refused.made[0]).toHaveProperty("article");
  });

  it("keeps today's stops for a TikTok whose caption is too thin to write from", async () => {
    const { deps, made } = setUp();
    await expect(runTikTokOverviewGeneration(clip, async () => null, deps)).rejects.toThrow(/no captions/);
    await expect(runTikTokOverviewGeneration(clip, heardNothing, deps)).rejects.toMatchObject({ reason: "nothing-to-summarise" });
    await expect(runTikTokOverviewGeneration(clip, async () => sung, deps)).rejects.toMatchObject({ reason: "nothing-to-summarise" });
    expect(made).toHaveLength(0);
  });
});

describe("runSocialOverviewGeneration", () => {
  const lastLine = "Fifth: turn the pot a quarter each morning.";
  const reel: SocialPost = {
    platform: "instagram",
    id: "DAbCdEfGh12",
    url: "https://www.instagram.com/reel/DAbCdEfGh12/",
    handle: "windowsillgarden",
    authorName: "Windowsill Garden",
    description: `Five ways to keep basil alive on a windowsill\n\n${"Water from below, never over the leaves. ".repeat(20)}${lastLine}`,
    media: "video",
    durationSeconds: 59,
    coverUrl: null,
    postedAt: null,
  };
  const words: SocialWords = {
    transcript: {
      videoId: "instagram:DAbCdEfGh12" as StoredTranscript["videoId"],
      segments: [{ startMs: 0, endMs: 4_000, text: "Pinch the top leaves first." }],
      generated: true,
      fetchedAt: "2026-11-23T09:00:00.000Z",
    },
    source: "social-transcribed",
  };

  const setUp = (held: Overview[] = []) => {
    const made: unknown[] = [];
    const kept: StoredTranscript[] = [];
    const store = {
      listTopics: async () => [],
      listClaims: async () => [],
      listUnreadable: async () => [],
      getOverview: async () => null,
      saveOverview: async () => {},
      listOverviews: async () => held,
    } as unknown as OverviewStore;
    const deps = {
      overviewStore: store,
      settingsStore: { get: async () => DEFAULT_SETTINGS },
      transcriptStore: {
        getTranscript: async () => null,
        saveTranscript: async (transcript: StoredTranscript) => {
          kept.push(transcript);
        },
        deleteTranscript: async () => {},
      } satisfies TranscriptStore,
      makeOverview: (async (input, { id }) => {
        made.push(input);
        return makeSocialOverview({ id });
      }) satisfies GenerationPipelineDeps["makeOverview"],
    };
    return { deps, made, kept };
  };

  it("keeps the words under the post's key and writes it as the post, with its whole description", async () => {
    const { deps, made, kept } = setUp();
    let progress: GenerationProgress | null = null;
    await runSocialOverviewGeneration(reel, async () => words, deps, { onProgress: (reported) => (progress = reported) });
    expect(kept[0]?.videoId).toBe("instagram:DAbCdEfGh12");
    const input = made[0] as { social: { kind: string; title: string }; video: { channel: string; fullDescription: string } };
    expect(input.social).toMatchObject({ kind: "instagram", title: "Five ways to keep basil alive on a windowsill" });
    expect(input.video.channel).toBe("Windowsill Garden");
    expect(input.video.fullDescription.endsWith(lastLine)).toBe(true);
    expect(progress).toMatchObject({ transcriptWords: 5, transcriptSource: "social-transcribed" });
  });

  it("writes a photo post from its description alone, as an article, never asking for words", async () => {
    const { deps, made, kept } = setUp();
    const findWords = async (): Promise<SocialWords> => {
      throw new Error("a photo post has no words to find");
    };
    await runSocialOverviewGeneration({ ...reel, media: "photo", durationSeconds: null }, findWords, deps);
    const input = made[0] as { social: { media: string }; article: { siteName: string; sections: { text: string }[] } };
    expect(input.social.media).toBe("photo");
    expect(input.article.siteName).toBe("Instagram");
    expect(input.article.sections[0]?.text.endsWith(lastLine)).toBe(true);
    expect(kept).toHaveLength(0);
  });

  it("hands a photo post laid out as a recipe to the writer with its recipe read, and says a recipe is coming", async () => {
    const { deps, made } = setUp();
    const description = `🍄 Creamy mushroom beans
Ingredients (Serves 2):
- 250g mushrooms, sliced
- 1 x 400g tin cannellini beans
- 2 tbsp crème fraîche
Method:
1. Fry the mushrooms in a hot pan until golden and dry.
2. Stir in the beans and crème fraîche and warm through gently.
#dinner`;
    const told: AboutToWrite[] = [];
    await runSocialOverviewGeneration(
      { ...reel, platform: "facebook", media: "photo", durationSeconds: null, description },
      async () => words,
      deps,
      {
        beforeWriting: async (about) => {
          told.push(about);
          return false;
        },
      },
    );
    const input = made[0] as { article: { recipe: { ingredients: string[]; yield: string | null } | null } };
    expect(input.article.recipe?.ingredients).toHaveLength(3);
    expect(input.article.recipe?.yield).toBe("Serves 2");
    expect(told).toEqual([{ kind: "article", recipe: true }]);
  });

  it("hands a photo post that isn't laid out as a recipe to the writer with no recipe", async () => {
    const { deps, made } = setUp();
    await runSocialOverviewGeneration({ ...reel, media: "photo", durationSeconds: null }, async () => words, deps);
    expect((made[0] as { article: { recipe: unknown } }).article.recipe).toBeNull();
  });

  it("refuses a photo post with too few words to write from, before spending anything", async () => {
    const { deps, made } = setUp();
    await expect(
      runSocialOverviewGeneration({ ...reel, media: "text", durationSeconds: null, description: "Sunday vibes" }, async () => words, deps),
    ).rejects.toBeInstanceOf(SocialPostTooShortError);
    expect(made).toHaveLength(0);
  });

  it("writes a reel with no words and nothing to transcribe from its caption alone, keeping it a reel", async () => {
    const { deps, made, kept } = setUp();
    await runSocialOverviewGeneration(reel, async () => null, deps);
    const input = made[0] as { social: { media: string }; article: { sections: { text: string }[] }; video?: unknown };
    expect(input.social.media).toBe("video");
    expect(input.article.sections[0]?.text.endsWith(lastLine)).toBe(true);
    expect(input.video).toBeUndefined();
    expect(kept).toHaveLength(0);
  });

  it("stops a reel with no words when its caption is only tags, before spending anything", async () => {
    const { deps, made } = setUp();
    await expect(
      runSocialOverviewGeneration({ ...reel, description: "#basil #herbs @windowsillgarden" }, async () => null, deps),
    ).rejects.toBeInstanceOf(SocialNoWordsError);
    expect(made).toHaveLength(0);
  });

  it("writes a reel heard as only music from its caption, when the caption carries it", async () => {
    const { deps, made } = setUp();
    const makeOverview: GenerationPipelineDeps["makeOverview"] = async (input, meta) => {
      if ("video" in input) {
        made.push(input);
        throw new NoSpeechError("nothing-to-summarise");
      }
      return deps.makeOverview(input, meta);
    };
    await runSocialOverviewGeneration(reel, async () => words, { ...deps, makeOverview });
    expect(made).toHaveLength(2);
    expect(made[1]).toHaveProperty("article");
  });

  it("stops a reel heard as only music when its caption is too thin to write from", async () => {
    const { deps } = setUp();
    const makeOverview: GenerationPipelineDeps["makeOverview"] = async () => {
      throw new NoSpeechError("nothing-to-summarise");
    };
    await expect(
      runSocialOverviewGeneration({ ...reel, description: "vibes #summer" }, async () => words, { ...deps, makeOverview }),
    ).rejects.toMatchObject({ reason: "nothing-to-summarise" });
  });

  it("writes a reel our transcriber heard no speech in from its caption, when the caption carries it", async () => {
    const { deps, made } = setUp();
    const heardNothing = async (): Promise<SocialWords> => {
      throw new TranscriptionFailedError("no-speech", "facebook");
    };
    await runSocialOverviewGeneration(reel, heardNothing, deps);
    expect(made[0]).toHaveProperty("article");
  });

  it("writes a reel from its caption whenever transcribing fails or is refused, and keeps the failure when the caption is thin", async () => {
    for (const failure of [new TranscriptionFailedError("failed", "instagram"), new TranscriptionRefusedError("not-enough", 40)]) {
      const { deps, made } = setUp();
      const failing = async (): Promise<SocialWords> => {
        throw failure;
      };
      await runSocialOverviewGeneration(reel, failing, deps);
      expect(made[0]).toHaveProperty("article");
      await expect(runSocialOverviewGeneration({ ...reel, description: "vibes #summer" }, failing, setUp().deps)).rejects.toBe(failure);
    }
  });

  it("stops a reel our transcriber heard no speech in when its caption is too thin, as a song", async () => {
    const { deps, made } = setUp();
    const heardNothing = async (): Promise<SocialWords> => {
      throw new TranscriptionFailedError("no-speech", "facebook");
    };
    await expect(runSocialOverviewGeneration({ ...reel, description: "vibes #summer" }, heardNothing, deps)).rejects.toMatchObject({
      reason: "nothing-to-summarise",
    });
    expect(made).toHaveLength(0);
  });

  it("writes a reel whose every line was heard as music from its caption, and keeps those lines for the reader", async () => {
    const { deps, made, kept } = setUp();
    const sung: SocialWords = { ...words, transcript: { ...words.transcript, musicSegments: [0] } };
    await runSocialOverviewGeneration(reel, async () => sung, deps);
    expect(made[0]).toHaveProperty("article");
    expect(kept[0]?.musicSegments).toEqual([0]);
  });

  it("writes a reel from what was said, leaving out the lines heard as music", async () => {
    const { deps, made } = setUp();
    const mixed: SocialWords = {
      ...words,
      transcript: {
        ...words.transcript,
        segments: [...words.transcript.segments, { startMs: 4_000, endMs: 50_000, text: "Go like a heart" }],
        musicSegments: [1],
      },
    };
    await runSocialOverviewGeneration(reel, async () => mixed, deps);
    expect((made[0] as { transcript: { text: string }[] }).transcript.map((segment) => segment.text)).toEqual([
      "Pinch the top leaves first.",
    ]);
  });

  it("stops a reel heard only as music when its caption is too thin to write from", async () => {
    const { deps, made } = setUp();
    const sung: SocialWords = { ...words, transcript: { ...words.transcript, musicSegments: [0] } };
    await expect(runSocialOverviewGeneration({ ...reel, description: "vibes #summer" }, async () => sung, deps)).rejects.toMatchObject({
      reason: "nothing-to-summarise",
    });
    expect(made).toHaveLength(0);
  });

  it("refuses a post already in the library before asking for its words", async () => {
    const { deps, made } = setUp([makeSocialOverview()]);
    let asked = false;
    await expect(
      runSocialOverviewGeneration(
        reel,
        async () => {
          asked = true;
          return words;
        },
        deps,
      ),
    ).rejects.toBeInstanceOf(ArticleAlreadyHeldError);
    expect(asked).toBe(false);
    expect(made).toHaveLength(0);
  });
});

describe("saving without an overview, and making it later", () => {
  const savedVideo = (notes: string | null): SavedCapture => ({
    id: OverviewId.parse("7a1c0f8e-3b52-4d6e-9f10-2c4b5a6d7e8f"),
    sourceKey: VIDEO.id!,
    url: VIDEO.url,
    keptAt: "2026-11-24T09:00:00.000Z",
    keptFrom: "phone",
    captureReason: "For the training plan",
    title: VIDEO.title,
    thumbnailUrl: VIDEO.thumbnailUrl,
    fromPlaylist: null,
    addedAt: null,
    playlistIndex: null,
    chosenAt: null,
    stage: "saved",
    source: youTubeSource(VIDEO),
    savedAt: "2026-11-24T09:00:00.000Z",
    notes,
  });

  it("saves a capture with its notes instead of writing, and asks no model", async () => {
    const { deps, inputs, saved } = makeDeps();
    const captures: Capture[] = [];

    const outcome = runOverviewGeneration(
      VIDEO.url,
      { ...deps, captureStore: { saveCapture: async (capture) => void captures.push(capture) } },
      { saveInstead: "phone" },
    );

    await expect(outcome).rejects.toBeInstanceOf(SavedWithoutOverview);
    expect(inputs).toEqual([]);
    expect(saved).toEqual([]);
    expect(captures[0]).toMatchObject({ stage: "saved", sourceKey: VIDEO.id, keptFrom: "phone" });
  });

  it("writes a saved video's overview under its id from its kept transcript and notes, with its reason", async () => {
    const { deps, inputs, saved } = makeDeps();
    const capture = savedVideo("Chapters and links in the description.");

    const overview = await runSavedOverviewGeneration(capture, deps, { captureReason: () => capture.captureReason ?? "" });

    expect(overview.id).toBe(capture.id);
    expect(inputs[0]?.video.fullDescription).toBe("Chapters and links in the description.");
    expect(inputs[0]?.transcript).toEqual([{ startMs: 0, endMs: 4_000, text: "Three cuts cover most of a week." }]);
    expect(saved[0]?.captureReason).toBe("For the training plan");
  });

  it("asks for the link to be read again when its words aren't on this device", async () => {
    const { deps, inputs } = makeDeps({ held: false });

    await expect(runSavedOverviewGeneration(savedVideo(null), deps)).rejects.toBeInstanceOf(SavedSourceNeedsReadingError);
    expect(inputs).toEqual([]);
  });
});
