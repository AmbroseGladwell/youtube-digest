import type { TikTokRead, TikTokSource, TikTokVideo } from "@overview/domain";
import { test, expect } from "../../support/fixtures.testHelper.js";
import { SIMULATED_ACCOUNT_ID, SIMULATED_EMAIL } from "../../network/BackendSimulator.testHelper.js";
import { generateOverviewFormTestIds } from "../../../src/features/newOverview/components/GenerateOverviewForm/GenerateOverviewFormTestIds.js";
import { makeArticleOverview, makeTikTokOverview } from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";

const SHOTS = process.env.IWFT_SHOTS;
const SIGNED_IN = {
  sync: true,
  syncConnection: { apiUrl: "https://sync.test", token: null, accountId: SIMULATED_ACCOUNT_ID, email: SIMULATED_EMAIL },
};
const LINK = "https://www.tiktok.com/@fellwalker/video/7438291055512345680";

const CAPTION = `Five things to pack for a winter day on the fells\n\n${"Take a spare warm layer, because the summit is always colder than the car park. ".repeat(4)}#hiking`;

const VIDEO: TikTokVideo = {
  id: "7438291055512345680",
  url: LINK,
  handle: "fellwalker",
  authorName: "Fell Walker",
  description: CAPTION,
  durationSeconds: 24,
  coverUrl: null,
  postedAt: "2026-11-18T12:00:00.000Z",
  captions: [],
};

const noCaptions: TikTokRead = { status: "read", video: VIDEO, transcript: null };

test("a TikTok with no captions and nothing to transcribe is written from a caption that carries it (OV-440)", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.ourKey.isAvailable();
  backendSimulator.tiktok.answerWith(noCaptions);
  backendSimulator.ourKey.isAvailable();
  await launcher.launch(SIGNED_IN);
  await launcher.appShell.openNewOverview();

  await page.getByTestId(generateOverviewFormTestIds.urlInput).fill(LINK);
  await page.getByTestId(generateOverviewFormTestIds.generateButton).click();

  await expect.poll(() => backendSimulator.ourKey.generations().length).toBe(1);
  const { input } = backendSimulator.ourKey.generations()[0]!;
  expect(input).toHaveProperty("social.kind", "tiktok");
  expect(input).toHaveProperty("article.siteName", "TikTok");
  expect(input).not.toHaveProperty("video");
});

test("a TikTok written from its caption reads as a post: no player, no Transcript tab, no timestamps, and says its words came from the caption", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  const tiktok = makeTikTokOverview();
  const source: TikTokSource = {
    ...(tiktok.source as TikTokSource),
    title: "Five things to pack for a winter day on the fells",
    captionWords: 70,
  };
  backendSimulator.overviews.seed({
    ...tiktok,
    source,
    article: makeArticleOverview().article!,
    keyPoints: makeArticleOverview().keyPoints,
  });
  const library = await launcher.launchExpectingLibrary();
  await library.nthCard(0).openReader();

  await expect(page.getByTestId("WordsCameFromLine.root")).toHaveText("From the post’s caption");
  await expect(page.getByTestId("TikTokPlayer.cover")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Transcript" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^\d+:\d\d$/ })).toHaveCount(0);
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/440-caption.png`, fullPage: true, animations: "disabled" });
  }
});
