import { SettingsPageObject } from "../../pageObjects/SettingsPageObject.testHelper.js";
import { FeedId, type FeedRead, type KeptCapture } from "@overview/domain";
import { test, expect } from "../../support/fixtures.testHelper.js";
import { SIMULATED_ACCOUNT_ID, SIMULATED_EMAIL } from "../../network/BackendSimulator.testHelper.js";
import { makeFeedEntry, makeFeedSnapshot, makeFollowedFeed } from "../../../src/features/feeds/types/FeedFactory.testHelper.js";
import { ANTHROPIC_KEY } from "../../support/apiKeysSeed.testHelper.js";
import { followOfferTestIds } from "../../../src/features/feeds/components/FollowOffer/FollowOfferTestIds.js";
import { generateOverviewFormTestIds } from "../../../src/features/newOverview/components/GenerateOverviewForm/GenerateOverviewFormTestIds.js";
import { podcastLinkStatusTestIds } from "../../../src/features/newOverview/components/PodcastLinkStatus/PodcastLinkStatusTestIds.js";

const SIGNED_IN = {
  apiKeys: ANTHROPIC_KEY,
  sync: true,
  syncConnection: { apiUrl: "https://sync.test", token: null, accountId: SIMULATED_ACCOUNT_ID, email: SIMULATED_EMAIL, firstName: "Ada" },
} as const;

const LINK = "https://feeds.historyshow.example/rss";
const SHOW: FeedRead = {
  status: "read",
  feed: makeFeedSnapshot([
    makeFeedEntry("ep-2", "2026-11-17T09:00:00.000Z", { title: "Why the Bronze Age Collapsed", durationSeconds: 4320 }),
    makeFeedEntry("ep-3", "2026-11-24T09:00:00.000Z", { title: "The Fall of Constantinople", durationSeconds: 3480 }),
    makeFeedEntry("ep-1", "2026-11-10T09:00:00.000Z", { title: "Inventing the Calendar", durationSeconds: 2640 }),
  ]),
};

test("a pasted feed link opens its preview, the reader sets its pace and order, and follows it with its latest", async ({
  launcher,
  backendSimulator,
}) => {
  backendSimulator.feeds.seedLookup(LINK, SHOW);

  await launcher.launch(SIGNED_IN);
  const dialog = await launcher.appShell.openNewOverview();
  await dialog.form.pasteUrl(LINK);

  const flow = dialog.feed;
  await flow.verifyPreview("Podcast", "The History Show");
  await flow.verifyFacts("3 episodes in the feed");
  await flow.verifyFacts("None in your library or queue yet");
  await flow.verifyPaceLine("Only when I choose · the default for feeds");
  await flow.verifyLatest(["The Fall of Constantinople", "Why the Bronze Age Collapsed", "Inventing the Calendar"]);
  await flow.verifySummary(
    "Each one waits in your queue, newest first, and only becomes an overview when you make it. Checked when you open the app.",
  );

  await flow.choose("oneADay", "oldestFirst");
  await flow.verifySummary(
    "1 new episode a day becomes an overview, oldest first, and each counts toward your month. Checked when you open the app.",
  );
  await flow.verifyBackfillLabel("Add the latest 3 to my queue");
  await flow.followWithBackfill();

  await flow.verifyIsHidden();
  await expect
    .poll(async () => (await backendSimulator.feeds.listFollowed()).map(({ pace, order, kind }) => [pace, order, kind]))
    .toEqual([["oneADay", "oldestFirst", "podcast"]]);
  const [feed] = await backendSimulator.feeds.listFollowed();
  expect(((await backendSimulator.captureStore.list()) as KeptCapture[]).map(({ fromFeed }) => fromFeed?.id)).toEqual([
    feed!.id,
    feed!.id,
    feed!.id,
  ]);
  expect((await backendSimulator.feeds.getCheck(feed!.id))?.seenEntryIds).toEqual(["ep-2", "ep-3", "ep-1"]);
  await expect
    .poll(() => backendSimulator.analytics.events().filter(({ name }) => name === "feeds.preview.followed"))
    .toEqual([
      {
        name: "feeds.preview.followed",
        props: expect.objectContaining({
          from: "dialog",
          kind: "podcast",
          backfill: true,
          queued: 3,
          pace: "oneADay",
          paceIsDefault: false,
          order: "oldestFirst",
        }),
      },
    ]);
});

test("a feed already followed says so, and at the limit of 50 nothing more is followed", async ({ page, launcher, backendSimulator }) => {
  backendSimulator.feeds.seedLookup(LINK, SHOW);
  backendSimulator.feeds.seedLookup("https://feeds.other.example/rss", {
    ...SHOW,
    feed: { ...SHOW.feed, feedUrl: "https://feeds.other.example/rss" },
  } as FeedRead);
  backendSimulator.feeds.seedFollowed(makeFollowedFeed());
  for (let index = 1; index < 50; index += 1) {
    backendSimulator.feeds.seedFollowed(
      makeFollowedFeed({ id: FeedId.parse(index.toString(16).padStart(64, "0")), feedUrl: `https://blog${index}.example/feed.xml` }),
    );
  }

  await launcher.launch(SIGNED_IN);
  const dialog = await launcher.appShell.openNewOverview();
  await dialog.form.pasteUrl(LINK);
  await dialog.feed.verifyFacts("You already follow The History Show. Only when I choose · newest first · 0 waiting.");
  await dialog.feed.verifyHasAction("cancel", false);

  await page.keyboard.press("Escape");
  const again = await launcher.appShell.openNewOverview();
  await again.form.pasteUrl("https://feeds.other.example/rss");
  await again.feed.verifyMessage("You follow 50 feeds, the most there can be.");
  expect(await backendSimulator.feeds.listFollowed()).toHaveLength(50);
  await again.feed.chooseAction("openSettings");
  await again.feed.verifyIsHidden();
  await new SettingsPageObject(launcher.appShell.testContext).verifySectionIsShown("following");
});

test("when our server is busy, or a site names no feed, the preview says so and follows nothing", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.feeds.seedLookup(LINK, { status: "failed", reason: "busy" });
  backendSimulator.feeds.seedLookup("https://blog.example/feed", { status: "failed", reason: "noFeedOnPage" });

  await launcher.launch(SIGNED_IN);
  const dialog = await launcher.appShell.openNewOverview();
  await dialog.form.pasteUrl(LINK);
  await dialog.feed.verifyMessage("We’re reading a lot of feeds right now.");

  await page.keyboard.press("Escape");
  const again = await launcher.appShell.openNewOverview();
  await again.form.pasteUrl("https://blog.example/feed");
  await again.feed.verifyMessage("This site doesn’t name a feed, so there’s nothing to follow.");
  await again.feed.verifyHasAction("makeOverview", true);
  expect(await backendSimulator.feeds.listFollowed()).toEqual([]);
});

const EPISODE_LINK = "https://podcasts.apple.com/gb/podcast/the-history-show/id42?i=1001";

test("while an episode is made, Follow the show opens its preview inside Create and comes back to Just now, followed", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.ourKey.isAvailable();
  backendSimulator.podcasts.answerWith({
    status: "read",
    episode: {
      feedUrl: SHOW.feed.feedUrl,
      guid: "ep-3",
      title: "The Fall of Constantinople",
      showName: "The History Show",
      publishedAt: "2026-11-24T09:00:00.000Z",
      durationSeconds: 3480,
      audioUrl: "https://cdn.show.example/ep-3.mp3",
      pageUrl: null,
      imageUrl: null,
      notes: "This week, a city falls.",
      notesKeywords: [],
      transcripts: [],
      chaptersUrl: null,
      linkFrom: "apple",
    },
  });
  backendSimulator.podcasts.wordsAre({
    videoId: "podcast:episode" as never,
    segments: Array.from({ length: 12 }, (_, index) => ({
      startMs: index * 4_000,
      endMs: (index + 1) * 4_000,
      text: "The city fell in the spring of 1453, after a siege that changed how walls were built.",
    })),
    generated: true,
    fetchedAt: "2026-11-28T09:00:00.000Z",
  });
  backendSimulator.feeds.seedLookup(SHOW.feed.feedUrl, SHOW);

  const { apiKeys: _ownKeys, ...onUs } = SIGNED_IN;
  await launcher.launch(onUs);
  const dialog = await launcher.appShell.openNewOverview();
  await dialog.form.fillUrl(EPISODE_LINK);
  await expect(page.getByTestId(podcastLinkStatusTestIds.found)).toBeVisible();
  await page.getByTestId(generateOverviewFormTestIds.generateButton).click();

  await expect(page.getByTestId(followOfferTestIds.offer)).toBeVisible();
  if (process.env.IWFT_SHOTS) {
    await page.screenshot({ path: `${process.env.IWFT_SHOTS}/219d-offer.png` });
  }
  await dialog.feed.openOffer("Follow the show");
  await dialog.feed.verifyPreview("Podcast", "The History Show");
  await expect(page.getByRole("button", { name: "Back to Just now" })).toBeVisible();
  await dialog.feed.followOnlyNew();

  await dialog.feed.verifyFollowingLine("Following The History Show · Podcast · Only when I choose");
  await dialog.verifyIsShown();
  if (process.env.IWFT_SHOTS) {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${process.env.IWFT_SHOTS}/219d-following.png` });
  }
  expect((await backendSimulator.feeds.listFollowed()).map(({ feedUrl }) => feedUrl)).toEqual([SHOW.feed.feedUrl]);
});

const SHOTS = process.env.IWFT_SHOTS;
const SIZES = { web: { width: 1200, height: 900 }, phone: { width: 390, height: 844 } } as const;

// Frames 219a, 219b and 219c of OV-219 Following From a Link, walked in order.
for (const [size, viewport] of Object.entries(SIZES)) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the follow preview, its pace and order, and a refusal, ${size}, ${colorScheme}`, async ({ page, launcher, backendSimulator }) => {
      const shot = async (frame: string) => {
        if (SHOTS) {
          await page.mouse.move(0, 0);
          await page.screenshot({ path: `${SHOTS}/${frame}-${size}-${colorScheme}.png` });
        }
      };
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      backendSimulator.feeds.seedLookup(LINK, SHOW);
      backendSimulator.feeds.seedLookup("https://feeds.gone.example/rss", {
        ...SHOW,
        feed: { ...SHOW.feed, freshness: "gone" },
      } as FeedRead);

      await launcher.launch(SIGNED_IN);
      const dialog = await launcher.appShell.openNewOverview();
      await dialog.form.pasteUrl(LINK);
      await dialog.feed.verifyPreview("Podcast", "The History Show");
      await shot("219a");
      await dialog.feed.choose("oneADay", "newestFirst");
      await shot("219a-5");

      await page.keyboard.press("Escape");
      const again = await launcher.appShell.openNewOverview();
      await again.form.pasteUrl("https://feeds.gone.example/rss");
      await again.feed.verifyMessage("This feed has gone.");
      await shot("219c-6");
    });
  }
}
