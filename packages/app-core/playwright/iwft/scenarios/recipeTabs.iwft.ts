import { ShareToken, shareSnapshot } from "@overview/domain";
import { expect, type Page } from "@playwright/test";
import { test } from "../../support/fixtures.testHelper.js";
import type { Launcher } from "../../support/Launcher.testHelper.js";
import { SIMULATED_EMAIL } from "../../network/BackendSimulator.testHelper.js";
import { Routes } from "../../../src/app/Routes.js";
import { makeRecipeOverview } from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";
import { DOUBLED_TEXT_SIZE, resetTextSizeIfChanged, setTextSize } from "../../support/reflowConditions.testHelper.js";

const PHONE = { width: 390, height: 844 };

const longRecipe = () => {
  const base = makeRecipeOverview();
  const ingredients = Array.from({ length: 18 }, (_, index) => `${index + 1}00g ingredient number ${index + 1}, finely chopped`);
  const steps = Array.from({ length: 10 }, (_, index) => ({
    text: `Step ${index + 1}: stir the pot over a medium heat for 5 minutes, scraping the bottom so nothing catches, then taste and season as you go.`,
    group: null,
  }));
  return makeRecipeOverview({ recipe: { ...base.recipe!, ingredients, steps, stepCount: steps.length } });
};

const tab = (page: Page, name: "ingredients" | "method") => page.getByTestId(`RecipeParts.tab.${name}`);
const panel = (page: Page, name: "ingredients" | "method") => page.getByTestId(`RecipeParts.panel.${name}`);

const scrollIntoRecipe = async (page: Page, by: number) => {
  await page.evaluate((distance) => {
    const bar = document.querySelector<HTMLElement>('[data-testid="RecipeParts.bar"]')!;
    window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY + distance, behavior: "instant" });
  }, by);
};

const barIsStuck = (page: Page) => page.getByTestId("RecipeParts.bar").evaluate((element) => element.hasAttribute("data-sticky-fade"));

test("on a phone a recipe's ingredients and method are two tabs, named with their counts, opening on Ingredients", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(makeRecipeOverview());
  const library = await launcher.launchExpectingLibrary();
  await page.setViewportSize(PHONE);
  await library.nthCard(0).openReader();

  const parts = page.getByRole("tablist", { name: "Recipe parts" });
  await expect(parts.getByRole("tab")).toHaveText(["Ingredients8", "Method4"]);
  await expect(page.getByRole("tab", { name: "Ingredients, 8 ingredients" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Method, 4 steps" })).toHaveAttribute("aria-selected", "false");
  await expect(page.getByRole("heading", { name: "Ingredients · 8" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Method · 4 steps" })).toHaveCount(0);
  await expect(panel(page, "ingredients")).toBeVisible();
  await expect(panel(page, "method")).toBeHidden();
  await expect(page.getByTestId("RecipeIngredients.readAloud")).toBeVisible();
  await expect(page.getByTestId("RecipeCookButton.root")).toHaveText("Cook step by step");
  await expect(page.getByTestId("RecipeMethod.cook")).toHaveCount(0);

  await tab(page, "method").click();
  await expect(panel(page, "method")).toBeVisible();
  await expect(panel(page, "ingredients")).toBeHidden();
  await expect(page.getByTestId("RecipeMethod.step")).toHaveCount(4);

  await page.keyboard.press("ArrowLeft");
  await expect(tab(page, "ingredients")).toBeFocused();
  await expect(tab(page, "ingredients")).toHaveAttribute("aria-selected", "true");
});

test("tablet and desktop keep the ingredients and method stacked, with no recipe tabs", async ({ page, launcher, backendSimulator }) => {
  backendSimulator.overviews.seed(makeRecipeOverview());
  const library = await launcher.launchExpectingLibrary();
  await page.setViewportSize({ width: 1024, height: 768 });
  await library.nthCard(0).openReader();

  await expect(page.getByRole("tablist", { name: "Recipe parts" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ingredients · 8" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Method · 4 steps" })).toBeVisible();
});

test("once the tabs stick, each one keeps its own place, and the rows stay stuck when switching", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(longRecipe());
  const library = await launcher.launchExpectingLibrary();
  await page.setViewportSize(PHONE);
  await library.nthCard(0).openReader();

  await tab(page, "method").click();
  await scrollIntoRecipe(page, 600);
  await expect.poll(() => barIsStuck(page)).toBe(true);
  const onMethod = await page.evaluate(() => window.scrollY);

  await tab(page, "ingredients").click();
  await expect(panel(page, "ingredients")).toBeVisible();
  await expect.poll(() => barIsStuck(page)).toBe(true);
  await expect(page.getByTestId("RecipeIngredients.line").first()).toBeInViewport();

  await tab(page, "method").click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(onMethod);
});

test("the narration moves the tab into the method by itself, and says so once", async ({ page, launcher, backendSimulator }) => {
  const base = makeRecipeOverview();
  backendSimulator.overviews.seed({ ...base, recipe: { ...base.recipe!, ingredients: ["2 leeks"] } });
  const library = await launcher.launchExpectingLibrary();
  await page.setViewportSize(PHONE);
  await library.nthCard(0).openReader();

  await page.getByTestId("RecipeIngredients.line").filter({ hasText: "2 leeks" }).click();
  await page.getByTestId("ReaderPlayerBar.playButton").click();

  await expect(page.getByTestId("RecipeMethod.activeStep")).toContainText("Heat the oven", { timeout: 20_000 });
  await expect(tab(page, "method")).toHaveAttribute("aria-selected", "true");
  await expect(panel(page, "method")).toBeVisible();
  await expect(page.getByTestId("RecipeParts.said")).toHaveText("Method");
  await expect(page.getByTestId("RecipeMethod.activeStep")).toBeInViewport();
  await expect(page.getByTestId("RecipeParts.back")).toHaveCount(0);
});

test("once the reader switches away, the voice carries on there and Back to where it's reading returns to it", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.overviews.seed(makeRecipeOverview());
  const library = await launcher.launchExpectingLibrary();
  await page.setViewportSize(PHONE);
  await library.nthCard(0).openReader();

  await tab(page, "method").click();
  await page.getByTestId("RecipeMethod.step").filter({ hasText: "Warm the rest" }).click();
  await page.getByTestId("ReaderPlayerBar.playButton").click();
  await expect(page.getByTestId("ReaderPlayerBar.label")).toContainText("Now reading · Method · step 2 of 4");

  await tab(page, "ingredients").click();
  await expect(panel(page, "ingredients")).toBeVisible();
  await expect(page.getByTestId("RecipeParts.back")).toHaveText("Back to where it’s reading");
  await expect(page.getByTestId("ReaderPlayerBar.label")).toContainText("Now reading · Method");
  await expect(tab(page, "ingredients")).toHaveAttribute("aria-selected", "true");

  await page.getByTestId("RecipeParts.back").click();
  await expect(tab(page, "method")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("RecipeMethod.activeStep")).toBeInViewport();
  await expect(page.getByTestId("RecipeParts.back")).toHaveCount(0);
});

test("switching recipe tabs on the reader is counted, with the part chosen", async ({ page, launcher, backendSimulator }) => {
  const recipe = makeRecipeOverview();
  backendSimulator.overviews.seed(recipe);
  const library = await launcher.launchExpectingLibrary({
    sync: true,
    syncConnection: { apiUrl: "https://sync.test", token: null, email: SIMULATED_EMAIL, firstName: "Ada" },
  });
  await page.setViewportSize(PHONE);
  await library.nthCard(0).openReader();

  await tab(page, "method").click();
  await tab(page, "ingredients").click();

  await expect
    .poll(() => backendSimulator.analytics.events().filter(({ name }) => name === "reader.recipeParts.switched"))
    .toEqual([
      { name: "reader.recipeParts.switched", props: { overviewId: recipe.id, part: "method" } },
      { name: "reader.recipeParts.switched", props: { overviewId: recipe.id, part: "ingredients" } },
    ]);
});

test("leaving cooking step by step comes back to the method tab", async ({ page, launcher, backendSimulator }) => {
  backendSimulator.overviews.seed(makeRecipeOverview());
  const library = await launcher.launchExpectingLibrary();
  await page.setViewportSize(PHONE);
  await library.nthCard(0).openReader();

  await page.getByTestId("RecipeCookButton.root").click();
  await expect(page.getByTestId("CookingMode.place")).toHaveText("Step 1");
  while ((await page.getByTestId("CookingMode.place").textContent()) !== "Step 2") {
    await page.getByTestId("CookingMode.forward").click();
  }
  await page.getByTestId("CookingMode.done").click();

  await expect(page.getByTestId("CookingMode.root")).toBeHidden();
  await expect(tab(page, "method")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("RecipeMethod.reachedStep")).toBeInViewport();
  await expect(page.getByTestId("RecipeCookButton.root")).toHaveText("Carry on from step 2");
});

const tabsFitOneRow = (page: Page) =>
  page.getByRole("tablist", { name: "Recipe parts" }).evaluate((list) => {
    const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    const counts = [...list.querySelectorAll<HTMLElement>("small")];
    const oneRow = new Set(tabs.map((tab) => Math.round(tab.getBoundingClientRect().top))).size === 1;
    const countsWhole =
      counts.length === 2 &&
      counts.every((count) => count.getBoundingClientRect().right <= count.closest("button")!.getBoundingClientRect().right + 0.5);
    return oneRow && countsWhole && list.scrollWidth <= list.clientWidth && tabs.every((tab) => tab.getClientRects().length === 1);
  });

test("at 400% zoom and with 200% text the two labels and their counts stay on one row", async ({ page, launcher, backendSimulator }) => {
  backendSimulator.overviews.seed(makeRecipeOverview());
  const library = await launcher.launchExpectingLibrary();
  await page.setViewportSize({ width: 320, height: 200 });
  await library.nthCard(0).openReader();
  await expect.poll(() => tabsFitOneRow(page)).toBe(true);

  await page.setViewportSize(PHONE);
  await setTextSize(page, DOUBLED_TEXT_SIZE);
  await expect.poll(() => tabsFitOneRow(page)).toBe(true);
  await resetTextSizeIfChanged(page);
});

const TOKEN = ShareToken.parse("k7Qm2x9RfTabcdef");

const openSharedRecipe = async (launcher: Launcher) => {
  await launcher.launchExpectingFirstRun();
  await launcher.inlineSharePayload({
    state: "shared",
    token: TOKEN,
    sharedAt: "2026-11-03T11:00:00.000Z",
    snapshot: shareSnapshot({ overview: makeRecipeOverview(), narration: null }),
  });
  await launcher.openPage(Routes.sharedOverview(TOKEN));
  await launcher.sharedOverviewPage.verifyIsShown();
};

test("the shared page on a phone has the same recipe tabs", async ({ page, launcher }) => {
  await page.setViewportSize(PHONE);
  await openSharedRecipe(launcher);

  await expect(page.getByRole("tablist", { name: "Recipe parts" }).getByRole("tab")).toHaveText(["Ingredients8", "Method4"]);
  await tab(page, "method").click();
  await expect(page.getByTestId("RecipeMethod.step")).toHaveCount(4);
  await expect(page.getByTestId("RecipeIngredients.line").first()).toBeHidden();
});
