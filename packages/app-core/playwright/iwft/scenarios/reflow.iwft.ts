import { expect, test } from "../../support/fixtures.testHelper.js";
import type { Launcher } from "../../support/Launcher.testHelper.js";
import { OverviewId, ShareToken, SourceKey, shareSnapshot, type Chat, type KeptCapture } from "@overview/domain";
import type { BackendSimulator } from "../../network/BackendSimulator.testHelper.js";
import type { AxeAllowance, PageObject } from "../../pageObjects/PageObject.testHelper.js";
import { libraryPageTestIds } from "../../../src/features/library/LibraryPage/LibraryPageTestIds.js";
import { SIMULATED_ACCOUNT_ID, SIMULATED_EMAIL } from "../../network/BackendSimulator.testHelper.js";
import { makeFeedEntry, makeFeedSnapshot, makeFollowedFeed } from "../../../src/features/feeds/types/FeedFactory.testHelper.js";
import { Routes } from "../../../src/app/Routes.js";
import { makeTopic } from "../../../src/features/overviews/types/TopicFactory.testHelper.js";
import { makeOverview, makeRecipeOverview } from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";
import { ARTICLE_TEXT_SOURCE, makeArticleTextOverview, makeStoredArticleText } from "@overview/store-conformance";
import { savedCaptureFrom } from "../../../src/features/captures/types/SavedCaptureFactory.testHelper.js";
import { applyReflowCondition, reflowConditions } from "../../support/reflowConditions.testHelper.js";
import { SUGGESTED_TEXTS, seedSuggestedQuestions } from "../../support/seedSuggestedQuestions.testHelper.js";

const FEED_LINK = "https://feeds.historyshow.example/rss";

const SIGNED_IN = {
  sync: true,
  syncConnection: { apiUrl: "https://sync.test", token: "session-token", email: SIMULATED_EMAIL, firstName: "Ada" },
};

const NOTE = makeOverview({
  inOneLine: "A talking-head explainer about three data points.",
  coreClaim: "The economy may finally be improving.",
  keyPoints: [
    { text: "Growth beat expectations.", range: null },
    { text: "Productivity is moving.", range: null },
    { text: "Hiring intent has turned.", range: null },
  ],
});

const KEPT_ON_A_PHONE: KeptCapture = {
  id: OverviewId.parse("6e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8a9b"),
  sourceKey: SourceKey.parse("keptVideo01"),
  url: "https://www.youtube.com/watch?v=keptVideo01",
  keptAt: "2026-11-24T20:00:00.000Z",
  keptFrom: "phone",
  captureReason: null,
  title: "Why the UK economy suddenly looks alright, and what the data actually says",
  thumbnailUrl: null,
  fromPlaylist: null,
  addedAt: null,
  playlistIndex: null,
  chosenAt: null,
  stage: "kept",
  source: null,
  waitingFor: "server",
  resumesAt: "2099-01-01T00:00:00.000Z",
  queueStatus: "waiting",
  problem: null,
};

const NOTE_TO_SAVE = makeOverview();

const askedEarlier = (question: string, minutesAgo: number): Chat => {
  const at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  return {
    id: `library:${crypto.randomUUID()}`,
    startedAt: at,
    messages: [
      { from: "reader", text: question, at },
      { from: "answer", text: "An answer.", at, citations: [], inSource: true },
    ],
  };
};

const EARLIER_QUESTIONS = ["What do my overviews agree on?", "Which ideas come up again and again?", "What could I act on this week?"];

interface Screen<Shown extends PageObject = PageObject> {
  name: string;
  open: (launcher: Launcher, backendSimulator: BackendSimulator) => Promise<Shown>;
  verify: (shown: Shown) => Promise<void>;
  brokenUntil?: Record<string, string>;
}

const screen = <Shown extends PageObject>(described: Screen<Shown>): Screen => described as unknown as Screen;

const SPOKEN_TIME_SAVED: AxeAllowance = { rule: "label-content-name-mismatch", testId: libraryPageTestIds.timeSavedButton };

const openLibrary = (launcher: Launcher, backendSimulator: BackendSimulator) => {
  backendSimulator.overviews.seedSynced(NOTE);
  return launcher.launchExpectingLibrary(SIGNED_IN);
};

const screens: Screen[] = [
  screen({
    name: "the library",
    open: openLibrary,
    verify: (library) => library.verifyReflows(),
  }),
  screen({
    name: "the library's filters",
    open: async (launcher, backendSimulator) => {
      const library = await openLibrary(launcher, backendSimulator);
      await library.openFiltersWhereFolded();
      return library;
    },
    verify: (library) => library.verifyFilterControlsCanBeReached(),
  }),
  screen({
    name: "Manage topics, renaming a topic",
    open: async (launcher, backendSimulator) => {
      const film = makeTopic({ name: "Film", description: "Films, including TV." });
      backendSimulator.overviews.seedTopic(film);
      backendSimulator.overviews.seedTopic(makeTopic({ name: "Parenting" }));
      backendSimulator.overviews.seed(makeOverview({ topicIds: [film.id] }));
      const library = await openLibrary(launcher, backendSimulator);
      const dialog = await library.filterMenu.openManageTopics();
      await dialog.select("Film");
      await dialog.startRename();
      await dialog.typeName("Documentaries");
      return dialog;
    },
    verify: (dialog) => dialog.verifyDialogCanBeUsed(),
  }),
  screen({
    name: "Manage topics, merging two topics",
    open: async (launcher, backendSimulator) => {
      const health = makeTopic({ name: "Health", description: "Wellbeing, illness and medical care." });
      const fitness = makeTopic({ name: "Fitness", description: "Exercise, training and sport." });
      backendSimulator.overviews.seedTopic(health);
      backendSimulator.overviews.seedTopic(fitness);
      backendSimulator.overviews.seed(makeOverview({ topicIds: [health.id, fitness.id] }));
      const library = await openLibrary(launcher, backendSimulator);
      const dialog = await library.filterMenu.openManageTopics();
      await dialog.select("Health", "Fitness");
      await dialog.openMerge();
      return dialog;
    },
    verify: (dialog) => dialog.verifyDialogCanBeUsed(),
  }),
  screen({
    name: "the account menu",
    open: async (launcher, backendSimulator) => {
      await openLibrary(launcher, backendSimulator);
      return launcher.appShell.accountMenu.open();
    },
    verify: (menu) => menu.verifyItemsCanBeReached(),
  }),
  screen({
    name: "the sort menu",
    open: async (launcher, backendSimulator) => {
      const library = await openLibrary(launcher, backendSimulator);
      await library.sortMenu.open();
      return library.sortMenu;
    },
    verify: (sort) => sort.verifyOptionsCanBeReached(),
  }),
  screen({
    name: "an overview with its player",
    open: async (launcher, backendSimulator) => {
      backendSimulator.narration.seedReady(NOTE);
      const library = await openLibrary(launcher, backendSimulator);
      return library.nthCard(0).openReader();
    },
    verify: (reader) => reader.verifyReflows(),
  }),
  screen({
    name: "an article's own text",
    open: async (launcher, backendSimulator) => {
      backendSimulator.overviews.seedSynced(makeArticleTextOverview());
      backendSimulator.transcripts.seed(
        makeStoredArticleText({
          sections: [
            {
              heading: "A heading long enough to wrap on a phone held upright, at four hundred percent",
              level: 2,
              anchor: null,
              paragraphs: [
                { number: 0, kind: "paragraph", text: `${ARTICLE_TEXT_SOURCE.title}: the county offered half, on one condition.` },
                { number: 1, kind: "listItem", text: "The town finds the rest by spring." },
                { number: 2, kind: "quote", text: "Nobody asked the ferry operators." },
                {
                  number: 3,
                  kind: "code",
                  text: "levy = total_cost - county_share  # a long line of code that has to wrap rather than scroll sideways",
                },
              ],
            },
          ],
        }),
      );
      const library = await launcher.launchExpectingLibrary(SIGNED_IN);
      const reader = await library.nthCard(0).openReader();
      await reader.clickTab("Article");
      return reader;
    },
    verify: (reader) => reader.verifyReflows(),
  }),
  screen({
    name: "an overview's chat",
    open: async (launcher, backendSimulator) => {
      const library = await openLibrary(launcher, backendSimulator);
      const reader = await library.nthCard(0).openReader();
      await reader.chat.openFromMenu();
      await reader.chat.verifyIsOpen(true);
      return reader.chat;
    },
    verify: (chat) => chat.verifyChatControlsCanBeReached(),
  }),
  screen({
    name: "an overview's actions menu",
    open: async (launcher, backendSimulator) => {
      const library = await openLibrary(launcher, backendSimulator);
      const reader = await library.nthCard(0).openReader();
      await reader.openActionsMenu();
      await reader.verifyActionsMenuIsShown(true);
      return reader;
    },
    verify: (reader) => reader.verifyActionsCanBeReached(),
  }),
  screen({
    name: "the follow preview",
    open: async (launcher, backendSimulator) => {
      backendSimulator.feeds.seedLookup(FEED_LINK, {
        status: "read",
        feed: makeFeedSnapshot([
          makeFeedEntry("ep-1", "2026-11-24T09:00:00.000Z", {
            title: "The Long and Winding History of Absolutely Everything, Part Twelve: The Calendar Reforms",
          }),
        ]),
      });
      await launcher.launch({ ...SIGNED_IN, syncConnection: { ...SIGNED_IN.syncConnection, accountId: SIMULATED_ACCOUNT_ID } });
      const dialog = await launcher.appShell.openNewOverview();
      await dialog.form.pasteUrl(FEED_LINK);
      await dialog.feed.verifyPreview("Podcast", "The History Show");
      return dialog.feed;
    },
    verify: (flow) => flow.verifyPreviewCanBeUsed(),
  }),
  screen({
    name: "the feedback box",
    open: async (launcher, backendSimulator) => {
      const library = await openLibrary(launcher, backendSimulator);
      const reader = await library.nthCard(0).openReader();
      const box = await reader.clickSendFeedback();
      await box.chooseKind("wrong");
      await box.type("The verdict felt wrong, and the section on pace was the most useful part.");
      return box;
    },
    verify: (box) => box.verifyBoxCanBeUsed(),
  }),
  screen({
    name: "the Ask page",
    open: async (launcher, backendSimulator) => {
      await openLibrary(launcher, backendSimulator);
      return launcher.appShell.openAsk();
    },
    verify: (ask) => ask.verifyReflows(),
  }),
  screen({
    name: "the Ask page's suggested questions",
    open: async (launcher, backendSimulator) => {
      seedSuggestedQuestions(backendSimulator);
      await openLibrary(launcher, backendSimulator);
      const ask = await launcher.appShell.openAsk();
      await ask.verifyQuestionCardsRead(SUGGESTED_TEXTS.slice(0, 3));
      return ask;
    },
    verify: (ask) => ask.verifyReflows(),
  }),
  screen({
    name: "the Ask drawer",
    open: async (launcher, backendSimulator) => {
      EARLIER_QUESTIONS.forEach((question, at) => backendSimulator.chats.seed(askedEarlier(question, at * 90)));
      await openLibrary(launcher, backendSimulator);
      const ask = await launcher.appShell.openAsk();
      await ask.openDrawerWhereFolded();
      return ask;
    },
    verify: (ask) => ask.verifyDrawerControlsCanBeReached(),
  }),
  screen({
    name: "the Queue page, with kept links",
    open: async (launcher, backendSimulator) => {
      backendSimulator.captureStore.seed(KEPT_ON_A_PHONE);
      backendSimulator.captureStore.seed({
        ...KEPT_ON_A_PHONE,
        id: OverviewId.parse("7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d"),
        sourceKey: SourceKey.parse("keptVideo02"),
        url: "https://www.youtube.com/watch?v=keptVideo02",
        title: "A second link kept on a phone, with a title long enough to wrap on a small screen",
        queueStatus: "failed",
        problem: "failed",
      });
      await openLibrary(launcher, backendSimulator);
      await launcher.openPage(Routes.queue());
      return launcher.appShell.queuePage.verifyIsShown();
    },
    verify: (queue) => queue.verifyReflows(),
  }),
  screen({
    name: "an item saved without an overview",
    open: async (launcher, backendSimulator) => {
      const saved = savedCaptureFrom(NOTE_TO_SAVE);
      backendSimulator.captureStore.seed(saved);
      await openLibrary(launcher, backendSimulator);
      await launcher.openPage(Routes.overview(saved.id));
      await launcher.savedItem.verifyTitleIs(NOTE_TO_SAVE.source.title);
      return launcher.savedItem;
    },
    verify: (savedItem) => savedItem.verifyReflows(),
  }),
  screen({
    name: "Settings › Following",
    open: async (launcher, backendSimulator) => {
      backendSimulator.feeds.seedFollowed(
        makeFollowedFeed({
          title: "The Long and Winding History of Absolutely Everything, With Friends",
          siteUrl: "https://the-long-and-winding-history-of-absolutely-everything.example.org",
        }),
      );
      await launcher.launch({ ...SIGNED_IN, syncConnection: { ...SIGNED_IN.syncConnection, accountId: SIMULATED_ACCOUNT_ID } });
      const settings = await launcher.appShell.openSettings();
      await settings.openSection("following");
      await settings.following.verifyFeeds(["The Long and Winding History of Absolutely Everything, With Friends"]);
      return settings.following;
    },
    verify: (following) => following.verifyReflows(),
  }),
  screen({
    name: "a recipe, with its servings and units",
    open: async (launcher, backendSimulator) => {
      backendSimulator.overviews.seedSynced(makeRecipeOverview());
      const library = await launcher.launchExpectingLibrary(SIGNED_IN);
      return library.nthCard(0).openReader();
    },
    verify: (reader) => reader.verifyReflows(),
  }),
  screen({
    name: "a recipe with no yield, scaled by ½× to 3×",
    open: async (launcher, backendSimulator) => {
      const recipe = makeRecipeOverview();
      backendSimulator.overviews.seedSynced(makeRecipeOverview({ recipe: { ...recipe.recipe!, yield: null } }));
      const library = await launcher.launchExpectingLibrary(SIGNED_IN);
      return library.nthCard(0).openReader();
    },
    verify: (reader) => reader.verifyReflows(),
  }),
  screen({
    name: "a shared recipe",
    open: async (launcher) => {
      const token = ShareToken.parse("reflowrecipe0001");
      await launcher.launchExpectingFirstRun();
      await launcher.inlineSharePayload({
        state: "shared",
        token,
        sharedAt: "2026-11-03T11:00:00.000Z",
        snapshot: shareSnapshot({ overview: makeRecipeOverview(), narration: null }),
      });
      await launcher.openPage(Routes.sharedOverview(token));
      return launcher.sharedOverviewPage.verifyIsShown();
    },
    verify: (shared) => shared.verifyReflows(),
  }),
  screen({
    name: "Settings",
    open: async (launcher, backendSimulator) => {
      await openLibrary(launcher, backendSimulator);
      await launcher.openPage(Routes.settings());
      return launcher.settingsPage.verifyIsShown();
    },
    verify: (settings) => settings.verifyReflows(),
  }),
];

const markBroken = (screen: Screen, check: string) => {
  const card = screen.brokenUntil?.[check];
  test.fail(card !== undefined, card);
};

for (const condition of reflowConditions) {
  test.describe(condition.name, () => {
    for (const screen of screens) {
      test(`${screen.name} can still be read and used`, async ({ page, launcher, backendSimulator }) => {
        markBroken(screen, condition.name);
        await applyReflowCondition(page, condition);
        await screen.verify(await screen.open(launcher, backendSimulator));
      });
    }
  });
}

test.describe("the browser's text size", () => {
  for (const screen of screens) {
    test(`${screen.name} grows with it`, async ({ launcher, backendSimulator }) => {
      markBroken(screen, "text");
      const shown = await screen.open(launcher, backendSimulator);
      await shown.verifyTextFollowsTheTextSetting();
    });
  }
});

test.describe("axe", () => {
  for (const screen of screens) {
    test(`finds nothing on ${screen.name}`, async ({ launcher, backendSimulator }) => {
      markBroken(screen, "axe");
      const shown = await screen.open(launcher, backendSimulator);
      await shown.verifyIsAccessible([SPOKEN_TIME_SAVED]);
    });
  }
});

test("a page that runs off the side fails the reflow check", async ({ page, launcher, backendSimulator }) => {
  const library = await openLibrary(launcher, backendSimulator);
  await page.evaluate(() => document.body.append(Object.assign(document.createElement("div"), { style: "width: 4000px; height: 1px" })));

  await expect(library.verifyReflows()).rejects.toThrow(/scrolls sideways/);
});
