import { FeedId, VideoId, type QueuedCapture } from "@overview/domain";
import { test, expect } from "../../support/fixtures.testHelper.js";
import { SIMULATED_ACCOUNT_ID, SIMULATED_EMAIL, type BackendSimulator } from "../../network/BackendSimulator.testHelper.js";
import { makeOverview } from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";
import { makeFollowedFeed } from "../../../src/features/feeds/types/FeedFactory.testHelper.js";
import { ANTHROPIC_KEY } from "../../support/apiKeysSeed.testHelper.js";

const SIGNED_IN = {
  apiKeys: ANTHROPIC_KEY,
  sync: true,
  syncConnection: { apiUrl: "https://sync.test", token: null, accountId: SIMULATED_ACCOUNT_ID, email: SIMULATED_EMAIL, firstName: "Ada" },
} as const;

const SHOW = makeFollowedFeed();
const CHANNEL = makeFollowedFeed({
  id: FeedId.parse("c".repeat(64)),
  feedUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCx",
  kind: "youTubeChannel",
  title: "Field Notes Science",
});
const BLOG = makeFollowedFeed({
  id: FeedId.parse("b".repeat(64)),
  feedUrl: "https://slowmoney.example/feed",
  kind: "blog",
  title: "Slow Money",
  unavailable: "gone",
});

const entry = (feed: typeof SHOW, id: string, title: string, queuedAt: string): QueuedCapture => ({
  videoId: VideoId.parse(id),
  url: `https://example.com/${id}`,
  title,
  thumbnailUrl: null,
  fromPlaylist: null,
  fromFeed: { id: feed.id, kind: feed.kind, title: feed.title },
  source:
    feed.kind === "podcast"
      ? {
          kind: "podcast",
          id: VideoId.parse(id),
          feedUrl: feed.feedUrl,
          guid: id,
          title,
          showName: feed.title ?? "",
          publishedAt: queuedAt,
          durationMs: 3_480_000,
          audioUrl: `https://cdn.example.com/${id}.mp3`,
          pageUrl: null,
          imageUrl: null,
          sharedFrom: `https://example.com/${id}`,
        }
      : null,
  queuedAt,
  status: "waiting",
  problem: null,
  chosenAt: null,
  addedAt: queuedAt,
  playlistIndex: null,
});

const seedTwo = (backendSimulator: BackendSimulator) => {
  backendSimulator.overviews.seed(makeOverview());
  backendSimulator.feeds.seedFollowed(SHOW);
  backendSimulator.feeds.seedFollowed(BLOG);
  backendSimulator.feeds.seedCheck({ feedId: SHOW.id, seenEntryIds: [], checkedAt: new Date().toISOString(), dropped: 3 });
  backendSimulator.playlists.seedQueued(entry(SHOW, "ep-new", "The Fall of Constantinople", "2026-11-28T09:00:00.000Z"));
  backendSimulator.playlists.seedQueued(entry(SHOW, "ep-old", "Inventing the Calendar", "2026-11-20T09:00:00.000Z"));
  backendSimulator.playlists.seedQueued(entry(BLOG, "post-1", "The case for boring investing", "2026-11-25T09:00:00.000Z"));
};

test("what a feed brings waits for the reader under its source, new since they last looked first, and the nav counts none of it", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  seedTwo(backendSimulator);
  await page.evaluate(
    ([key, looked]) => localStorage.setItem(key!, JSON.stringify({ open: {}, lastLooked: { [looked!]: "2026-11-25T00:00:00.000Z" } })),
    [`overview.waitingForYou.${SIMULATED_ACCOUNT_ID}`, SHOW.id],
  );

  await launcher.launch(SIGNED_IN);
  await launcher.appShell.sidebar.verifyQueueReads("Queue, 3 waiting for you");
  await launcher.appShell.sidebar.verifyQueueForYou("3 waiting for you");
  await launcher.appShell.openQueue();
  const queuePage = await launcher.appShell.queuePage.verifyIsShown();

  await queuePage.verifyWaitingForYou("Waiting for you · 3", [
    "The Fall of Constantinople",
    "Inventing the Calendar",
    "The case for boring investing",
  ]);
  await queuePage.verifySources([true, true]);
  await queuePage.verifySourceHeading(0, "Podcast · Only when I choose · 2 waiting1 new");
  await queuePage.verifyNewSince(["The Fall of Constantinople"]);
  await queuePage.verifyCapLine("Keeps its newest 20. 3 older ones dropped off.");
  await queuePage.verifySourceHeading(1, "Blog · gone: the site removed its feed. These can still be made.");
  await queuePage.verifyCheckedLine("Feeds checked when you opened the app, just now.");
});

test("with three or more sources they start folded, and opening one is remembered on this device", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  seedTwo(backendSimulator);
  backendSimulator.feeds.seedFollowed(CHANNEL);
  backendSimulator.playlists.seedQueued(entry(CHANNEL, "VIDEO000001", "Why Glass Is Transparent", "2026-11-26T09:00:00.000Z"));

  await launcher.launch(SIGNED_IN);
  await launcher.appShell.openQueue();
  const queuePage = await launcher.appShell.queuePage.verifyIsShown();
  await queuePage.verifySources([false, false, false]);
  await queuePage.toggleSource(1);
  await queuePage.verifySources([false, true, false]);

  expect(
    await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").open, `overview.waitingForYou.${SIMULATED_ACCOUNT_ID}`),
  ).toEqual({
    [BLOG.id]: true,
  });
});

const SHOTS = process.env.IWFT_SHOTS;
const SIZES = { web: { width: 1200, height: 900 }, phone: { width: 390, height: 844 } } as const;

// Frames 219e and 219h of OV-219 Waiting in the Queue.
for (const [size, viewport] of Object.entries(SIZES)) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`Waiting for you and the Queue item, ${size}, ${colorScheme}`, async ({ page, launcher, backendSimulator }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      seedTwo(backendSimulator);
      await page.evaluate(
        ([key, looked]) => localStorage.setItem(key!, JSON.stringify({ open: {}, lastLooked: { [looked!]: "2026-11-25T00:00:00.000Z" } })),
        [`overview.waitingForYou.${SIMULATED_ACCOUNT_ID}`, SHOW.id],
      );
      await launcher.launch(SIGNED_IN);
      if (SHOTS) {
        await page.screenshot({ path: `${SHOTS}/219h-${size}-${colorScheme}.png` });
      }
      await launcher.appShell.openQueue();
      const queuePage = await launcher.appShell.queuePage.verifyIsShown();
      await queuePage.verifySources([true, true]);
      if (SHOTS) {
        await page.mouse.move(0, 0);
        await page.screenshot({ path: `${SHOTS}/219e-${size}-${colorScheme}.png`, fullPage: true });
      }
    });
  }
}
