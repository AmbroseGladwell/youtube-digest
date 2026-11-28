import { FeedId, PlaylistId, VideoId, type QueuedCapture } from "@overview/domain";
import { test, expect } from "../../support/fixtures.testHelper.js";
import { SIMULATED_ACCOUNT_ID, SIMULATED_EMAIL } from "../../network/BackendSimulator.testHelper.js";
import { makeOverview } from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";
import { makeFollowedFeed } from "../../../src/features/feeds/types/FeedFactory.testHelper.js";
import { SettingsPageObject } from "../../pageObjects/SettingsPageObject.testHelper.js";
import { makeFollowedPlaylist } from "../../../src/features/playlists/types/PlaylistFactory.testHelper.js";
import { PSYCHOLOGY_ID, psychologyPlaylist } from "../../network/fixtures/playlistFixtures.js";
import { ANTHROPIC_KEY } from "../../support/apiKeysSeed.testHelper.js";

const SIGNED_IN = {
  apiKeys: ANTHROPIC_KEY,
  sync: true,
  syncConnection: { apiUrl: "https://sync.test", token: null, accountId: SIMULATED_ACCOUNT_ID, email: SIMULATED_EMAIL, firstName: "Ada" },
} as const;

const SHOW = makeFollowedFeed({ siteUrl: "https://historyshow.example" });
const CHANNEL = makeFollowedFeed({
  id: FeedId.parse("c".repeat(64)),
  feedUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCx",
  siteUrl: "https://www.youtube.com/channel/UCx",
  kind: "youTubeChannel",
  title: "Field Notes Science",
});
const BLOG = makeFollowedFeed({
  id: FeedId.parse("b".repeat(64)),
  feedUrl: "https://slowmoney.example/feed",
  siteUrl: "https://slowmoney.example",
  kind: "blog",
  title: "Slow Money",
  unavailable: "gone",
});

const waiting = (id: string): QueuedCapture => ({
  videoId: VideoId.parse(id),
  url: `https://example.com/${id}`,
  title: id,
  thumbnailUrl: null,
  fromPlaylist: null,
  fromFeed: { id: SHOW.id, kind: SHOW.kind, title: SHOW.title },
  source: null,
  queuedAt: "2026-11-28T09:00:00.000Z",
  status: "waiting",
  problem: null,
  chosenAt: null,
  addedAt: "2026-11-28T09:00:00.000Z",
  playlistIndex: null,
});

test("Settings › Following lists every kind in its own section, with what waits, and a gone feed says so", async ({
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(makeOverview({ fromFeed: { id: SHOW.id, kind: "podcast", title: SHOW.title } }));
  backendSimulator.feeds.seedFollowed(SHOW);
  backendSimulator.feeds.seedFollowed(CHANNEL);
  backendSimulator.feeds.seedFollowed(BLOG);
  backendSimulator.playlists.seedQueued(waiting("ep-1"));
  backendSimulator.playlists.seedQueued(waiting("ep-2"));

  await launcher.launch(SIGNED_IN);
  const settings = await launcher.appShell.openSettings();
  await settings.verifyRowReads("following", "Following 3");
  await settings.openSection("following");

  await settings.following.verifyCount("Following 3 of 50 feeds · playlists don’t count");
  await settings.following.verifySections(["Podcasts · 1", "YouTube channels · 1", "Blogs · 1"]);
  await settings.following.verifyFeeds([SHOW.title!, "Field Notes Science", "Slow Money"]);
  await settings.following.verifyMeta(0, "Podcast · historyshow.example · 1 made", "2 waiting");
  await settings.following.verifyGone("Gone: slowmoney.example no longer has a feed, so nothing new will arrive.");

  await settings.following.choosePace(SHOW.title!, "Up to 1 a day");
  await settings.following.verifyPace(SHOW.title!, "Up to 1 a day");
  await expect.poll(async () => (await backendSimulator.feeds.listFollowed()).find((feed) => feed.id === SHOW.id)?.pace).toBe("oneADay");
});

test("unfollowing asks once inline, takes its waiting entries, and leaves made overviews and their From line", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(makeOverview({ fromFeed: { id: SHOW.id, kind: "podcast", title: SHOW.title } }));
  backendSimulator.feeds.seedFollowed(SHOW);
  backendSimulator.playlists.seedQueued(waiting("ep-1"));

  const home = await launcher.launch(SIGNED_IN);
  const reader = await (await home.verifyShowsLibrary()).cardWithTitle("Example").openReader();
  await reader.verifyFeedFromLine(`From ${SHOW.title} podcast`, true);

  const settings = await launcher.appShell.openSettings();
  await settings.openSection("following");
  await settings.following.keepFollowing(SHOW.title!);
  await settings.following.unfollow(SHOW.title!, `Unfollow ${SHOW.title}? The 1 waiting go. Overviews you made stay.`);

  await settings.following.verifyEmpty();
  expect(await backendSimulator.feeds.listFollowed()).toEqual([]);
  expect(await backendSimulator.playlists.listQueue()).toEqual([]);

  await page.goBack();
  await page.goBack();
  await reader.verifyFeedFromLine(`From ${SHOW.title} podcast`, false);
});

test("the old playlists address opens Following, and a link that can't be followed says so in place", async ({ page, launcher }) => {
  await launcher.launch(SIGNED_IN);
  await page.evaluate(() => window.history.pushState({}, "", "/settings/playlists"));
  await page.evaluate(() => window.dispatchEvent(new PopStateEvent("popstate")));
  const settings = new SettingsPageObject(launcher.appShell.testContext);
  await settings.verifySectionIsShown("following");
  await settings.following.verifyEmpty();

  await settings.following.paste("not a link");
  await settings.following.verifyLinkError(
    "That link isn’t something we can follow. Paste a podcast, a YouTube channel, a blog’s address or its feed.",
  );
});

const SHOTS = process.env.IWFT_SHOTS;
const SIZES = { web: { width: 1200, height: 900 }, phone: { width: 390, height: 844 } } as const;

// Frames 219i, 219i-2, 219j and 219k of OV-219 Settings and the From Line.
for (const [size, viewport] of Object.entries(SIZES)) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`Settings › Following and the From line, ${size}, ${colorScheme}`, async ({ page, launcher, backendSimulator }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      backendSimulator.overviews.seed(makeOverview({ fromFeed: { id: SHOW.id, kind: "podcast", title: SHOW.title } }));
      backendSimulator.feeds.seedFollowed(SHOW);
      backendSimulator.feeds.seedFollowed(CHANNEL);
      backendSimulator.feeds.seedFollowed(BLOG);
      backendSimulator.playlists.seed(psychologyPlaylist());
      backendSimulator.playlists.seedFollowed(makeFollowedPlaylist({ id: PlaylistId.parse(PSYCHOLOGY_ID), pace: "whenChosen" }));
      backendSimulator.feeds.seedCheck({ feedId: SHOW.id, seenEntryIds: [], checkedAt: new Date(Date.now() - 4 * 60_000).toISOString() });
      backendSimulator.playlists.seedQueued(waiting("ep-1"));
      backendSimulator.playlists.seedQueued(waiting("ep-2"));

      const home = await launcher.launch(SIGNED_IN);
      const reader = await (await home.verifyShowsLibrary()).cardWithTitle("Example").openReader();
      await reader.verifyFeedFromLine(`From ${SHOW.title} podcast`, true);
      if (SHOTS) {
        await page.screenshot({ path: `${SHOTS}/219k-${size}-${colorScheme}.png` });
      }
      const settings = await launcher.appShell.openSettings();
      await settings.openSection("following");
      await settings.following.verifyFeeds([SHOW.title!, "Field Notes Science", "Slow Money"]);
      if (SHOTS) {
        await page.mouse.move(0, 0);
        await page.screenshot({ path: `${SHOTS}/219i-${size}-${colorScheme}.png`, fullPage: true });
        await page.getByRole("button", { name: `Unfollow ${SHOW.title}` }).click();
        await page.screenshot({ path: `${SHOTS}/219i2-${size}-${colorScheme}.png`, fullPage: true });
      }
    });
  }
}
