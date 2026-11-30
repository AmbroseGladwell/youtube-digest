import { expect, test } from "../../support/fixtures.testHelper.js";
import {
  makeArticleOverview,
  makeRecipeOverview,
  makeSocialOverview,
} from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";
import { OverviewId, VideoId, type Overview, type SocialSource } from "@overview/domain";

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

  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/434a-rows.png`, fullPage: true });
  }
});

test("a post's note names its kind in the byline row, and a recipe post in its source line", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  const [, photo, , recipe] = rows();
  backendSimulator.overviews.seed(photo!);
  backendSimulator.overviews.seed(recipe!);
  await launcher.launchExpectingLibrary();

  await page.getByRole("link", { name: "How I grow tomatoes on a balcony all summer" }).click();
  await expect(page.getByTestId("ReaderMasthead.channel").locator("..").getByTestId("KindChip.root")).toHaveText("Instagram post");
  await page.goBack();
  await page.getByRole("link", { name: "Weeknight ragù with whatever’s in the fridge" }).click();
  await expect(page.getByTestId("ReaderMasthead.sourceLine")).toHaveText("Nonna Cooks · Instagram post");
});
