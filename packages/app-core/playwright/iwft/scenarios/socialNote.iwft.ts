import { expect, test } from "../../support/fixtures.testHelper.js";
import {
  makeArticleOverview,
  makeRecipeOverview,
  makeSocialOverview,
} from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";
import { OverviewId, ShareToken, VideoId, shareSnapshot, type Overview, type SocialSource } from "@overview/domain";
import { Routes } from "../../../src/app/Routes.js";

const SHOTS = process.env.IWFT_SHOTS;

const cover = (width: number, height: number, fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${fill}"/></svg>`)}`;

const reel = makeSocialOverview();
const reelSource = reel.source as SocialSource;
const { article } = makeArticleOverview();

const post = (id: string, source: Partial<SocialSource>, overrides: Partial<Overview> = {}): Overview =>
  makeSocialOverview({
    id: OverviewId.parse(`0000000${id}-0000-4000-8000-000000000000`),
    source: {
      ...reelSource,
      id: VideoId.parse(`post${id}`),
      url: `https://www.instagram.com/p/post${id}/`,
      media: "photo",
      durationMs: null,
      ...source,
    },
    article,
    ...overrides,
  });

const rows = (): Overview[] => [
  makeSocialOverview({ source: { ...reelSource, title: "Three mistakes that slow down your 5k", imageUrl: cover(270, 480, "#3d4a3a") } }),
  post("1", { title: "How I grow tomatoes on a balcony all summer", imageUrl: cover(400, 400, "#6e5a3a") }),
  post("4", {
    title: "5 pension facts nobody tells you in your thirties",
    imageUrl: cover(400, 400, "#3b4d5c"),
    imageCount: 6,
    wordCount: 690,
  }),
  post("2", { kind: "facebook", title: "Planting dates for this winter at the allotment", media: "text", imageUrl: null, handle: null }),
  post(
    "3",
    { title: "Weeknight ragù with whatever’s in the fridge", authorName: "Nonna Cooks", imageUrl: cover(400, 400, "#7a5a3a") },
    { recipe: makeRecipeOverview().recipe },
  ),
];

test("a reel and a post read as a pair: their chips, a square post, a quote mark for a text post, and a recipe post's platform in its byline", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  for (const overview of rows()) {
    backendSimulator.overviews.seed(overview);
  }
  await launcher.launchExpectingLibrary();

  const row = (title: string) => page.getByRole("article").filter({ hasText: title });
  await expect(row("Three mistakes").getByTestId("KindChip.root")).toHaveText("Instagram reel");
  await expect(row("How I grow tomatoes").getByTestId("KindChip.root")).toHaveText("Instagram post");
  await expect(row("Planting dates").getByTestId("KindChip.root")).toHaveText("Facebook post");
  await expect(row("Weeknight ragù").getByTestId("KindChip.root")).toHaveText("Recipe · 4 servings");
  await expect(row("Weeknight ragù")).toContainText("Nonna Cooks · Instagram post");

  const square = await row("How I grow tomatoes").getByTestId("OverviewThumbnail.image").boundingBox();
  expect(square!.width / square!.height).toBeCloseTo(1, 1);
  await expect(row("Planting dates").getByTestId("OverviewThumbnail.quoteTile")).toHaveText("“");
  await expect(row("5 pension facts").getByTestId("OverviewThumbnail.imageCount")).toHaveText("6");
  await expect(row("5 pension facts").getByTestId("LibraryOverviewCard.metaLength")).toHaveText("· 6 images · 3 min post");

  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/434a-rows.png`, fullPage: true });
  }
});

test("a post's note names its kind in the byline row, and a recipe post in its source line", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  const [, photo, , , recipe] = rows();
  backendSimulator.overviews.seed(photo!);
  backendSimulator.overviews.seed(recipe!);
  await launcher.launchExpectingLibrary();

  await page.getByRole("link", { name: "How I grow tomatoes on a balcony all summer" }).click();
  await expect(page.getByTestId("ReaderMasthead.channel").locator("..").getByTestId("KindChip.root")).toHaveText("Instagram post");
  await page.goBack();
  await page.getByRole("link", { name: "Weeknight ragù with whatever’s in the fridge" }).click();
  await expect(page.getByTestId("ReaderMasthead.sourceLine")).toHaveText("Nonna Cooks · Instagram post");
});

test("a recipe read from a post's caption is a recipe note, with no tabs or player, and cooks step by step (OV-450)", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  const { recipe } = makeRecipeOverview();
  backendSimulator.overviews.seed(
    post("5", { kind: "facebook", title: "Creamy mushroom beans", authorName: "Weeknight Kitchen" }, { article: null, recipe }),
  );
  backendSimulator.overviews.seed(
    makeSocialOverview({
      id: OverviewId.parse("00000006-0000-4000-8000-000000000000"),
      source: { ...reelSource, id: VideoId.parse("reel6"), title: "One-pan lemon orzo", captionWords: 90 },
      article: null,
      recipe,
    }),
  );
  await launcher.launchExpectingLibrary();

  const row = (title: string) => page.getByRole("article").filter({ hasText: title });
  await expect(row("Creamy mushroom beans").getByTestId("KindChip.root")).toHaveText("Recipe · 4 servings");
  await expect(row("Creamy mushroom beans")).toContainText("Weeknight Kitchen · Facebook post");

  await page.getByRole("link", { name: "Creamy mushroom beans" }).click();
  await expect(page.getByTestId("ReaderMasthead.sourceLine")).toHaveText("Weeknight Kitchen · Facebook post");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ingredients · 8" })).toBeVisible();
  await page.getByTestId("RecipeCookButton.root").click();
  await expect(page.getByTestId("CookingMode.action")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("CookingMode.root")).toBeHidden();

  await page.goBack();
  await page.getByRole("link", { name: "One-pan lemon orzo" }).click();
  await expect(page.getByRole("heading", { name: "Ingredients · 8" })).toBeVisible();
  await expect(page.getByTestId("WordsCameFromLine.root")).toHaveText("From the post’s caption");
  await expect(page.getByRole("tab")).toHaveCount(0);
});

const captionReel = (written: "both" | "caption"): Overview =>
  makeSocialOverview({
    source: { ...reelSource, title: "Banana oat cookies with three ingredients", imageUrl: cover(270, 480, "#7a5a3a"), captionWords: 42 },
    ...(written === "caption"
      ? { article: { ...article!, chapters: article!.chapters.slice(0, 1), keyPointChapters: [0, 0, 0], readAnyway: null } }
      : {
          keyPoints: [
            { text: "Start slower than feels right.", range: { startMs: 6_000, endMs: 12_000 } },
            { text: "Shorten your stride on hills.", range: { startMs: 19_000, endMs: 26_000 } },
            { text: "The caption's warm-up: five minutes easy, then four strides.", range: null },
          ],
        }),
  });

test("a reel made from its speech and caption says so after the meta line, and keeps its Transcript tab", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(captionReel("both"));
  const library = await launcher.launchExpectingLibrary();
  await library.nthCard(0).openReader();

  const line = page.getByTestId("WordsCameFromLine.root");
  await expect(line).toHaveText("From the video and its caption");
  const meta = await page.getByTestId("ReaderMasthead.meta").boundingBox();
  expect((await line.boundingBox())!.y).toBeGreaterThan(meta!.y);
  await expect(page.getByRole("tab")).toHaveText(["Overview", "Transcript"]);
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/434c-head.png` });
  }
});

test("a reel written from its caption says so, reads like a post with no Transcript tab and no timestamps", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(captionReel("caption"));
  const library = await launcher.launchExpectingLibrary();
  await library.nthCard(0).openReader();

  await expect(page.getByTestId("WordsCameFromLine.root")).toHaveText("From the post’s caption");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^\d+:\d\d$/ })).toHaveCount(0);
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/434d-caption.png`, fullPage: true });
  }
});

test("a reel made from the video alone, and a post, say nothing about where the words came from", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(makeSocialOverview({ source: { ...reelSource, captionWords: 0 } }));
  const library = await launcher.launchExpectingLibrary();
  await library.nthCard(0).openReader();
  await expect(page.getByTestId("ReaderMasthead.meta")).toBeVisible();
  await expect(page.getByTestId("WordsCameFromLine.root")).toHaveCount(0);
});

test("a shared reel says where its words came from after its meta line", async ({ page, launcher }) => {
  const token = ShareToken.parse("k7Qm2x9RfTcaptio");
  await launcher.launch({ sync: true, defaultApiUrl: "https://sync.test" });
  await launcher.inlineSharePayload({
    state: "shared",
    token,
    sharedAt: "2026-11-30T11:00:00.000Z",
    snapshot: shareSnapshot({ overview: captionReel("both"), narration: null }),
  });
  await launcher.openPage(Routes.sharedOverview(token));
  await launcher.sharedOverviewPage.verifyIsShown();

  await expect(page.getByTestId("SharedOverviewPage.kindChip")).toHaveText("Instagram reel");
  await expect(page.getByTestId("WordsCameFromLine.root")).toHaveText("From the video and its caption");
});

test("a post with several chapters lists them in its Chapters tab, with no page to open and no caption promising one", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(post("5", { title: "Planting dates for this winter at the allotment", wordCount: 2070 }));
  const library = await launcher.launchExpectingLibrary();
  await library.nthCard(0).openReader();

  await expect(page.getByText(/Chapter links open the article/)).toHaveCount(0);
  await page.getByRole("tab", { name: "Chapters" }).click();
  await expect(page.getByTestId("ArticleChaptersPanel.row")).toHaveCount(3);
  await expect(page.getByTestId("ArticleChaptersPanel.open")).toHaveCount(0);
  await expect(page.getByText(/Each chapter opens the article/)).toHaveCount(0);
  await expect(page.getByTestId("ArticleChaptersPanel.row").last()).toBeVisible();
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/437-chapters.png`, animations: "disabled" });
  }
});
