import type { Page } from "@playwright/test";
import { articleSourceId, type ExtractedArticle } from "@overview/domain";
import { test, expect } from "../../support/fixtures.testHelper.js";
import { SIMULATED_ACCOUNT_ID, SIMULATED_EMAIL } from "../../network/BackendSimulator.testHelper.js";
import { makeArticleOverview } from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";
import { articleTextPanelTestIds } from "../../../src/features/reader/components/ArticleTextPanel/ArticleTextPanelTestIds.js";
import { overviewActionsMenuTestIds } from "../../../src/features/reader/components/OverviewActionsMenu/OverviewActionsMenuTestIds.js";
import { readerTabsTestIds } from "../../../src/features/reader/components/ReaderTabs/ReaderTabsTestIds.js";

const SIGNED_IN = {
  sync: true,
  syncConnection: { apiUrl: "https://sync.test", token: null, accountId: SIMULATED_ACCOUNT_ID, email: SIMULATED_EMAIL },
};
const MADE = makeArticleOverview();
const ARTICLE: ExtractedArticle = {
  url: MADE.source.kind === "web" ? MADE.source.url : "",
  title: MADE.source.title,
  siteName: "The Harbour Post",
  author: "Asha Rao",
  publishedAt: null,
  language: "en",
  imageUrl: null,
  sections: [
    {
      heading: null,
      anchor: null,
      level: null,
      text: "The bridge has been closed since March.\n\nThe county reused a survey from 2011.",
      kinds: ["paragraph", "paragraph"],
      links: [],
    },
    {
      heading: "Who pays",
      anchor: "who-pays",
      level: 2,
      text: "Council tax covers half.\n\nA water levy covers the rest.\n\nNobody asked the ferry operators.",
      kinds: ["listItem", "listItem", "quote"],
      links: [],
    },
  ],
  wordCount: 3220,
  recipe: null,
};

const articleTab = (page: Page) => page.getByTestId(readerTabsTestIds.root).getByRole("tab", { name: "Article" });

test("an article saved before its text was kept has no Article tab; made again, the tab reads its text under its headings, and search finds a sentence", async ({
  page,
  launcher,
  backendSimulator,
}) => {
  backendSimulator.ourKey.isAvailable();
  backendSimulator.articles.answerWith({ status: "read", article: ARTICLE });
  backendSimulator.overviews.seed({ ...MADE, source: { ...MADE.source, id: await articleSourceId(ARTICLE.url) } } as never);
  const library = await launcher.launchExpectingLibrary(SIGNED_IN);
  await library.nthCard(0).openReader();
  await expect(page.getByTestId(readerTabsTestIds.root).getByRole("tab")).toHaveText(["Overview", "Chapters"]);

  await page.getByTestId(overviewActionsMenuTestIds.trigger).click();
  await page.getByRole("menuitem", { name: "Regenerate", exact: true }).click();
  await expect.poll(() => backendSimulator.ourKey.generations().length).toBe(1);
  await library.nthCard(0).openReader();

  await articleTab(page).click();
  const panel = page.getByTestId(articleTextPanelTestIds.root);
  await expect(panel.getByRole("heading", { name: "Who pays" })).toBeVisible();
  await expect(panel.getByTestId(articleTextPanelTestIds.paragraph)).toHaveText([
    "The bridge has been closed since March.",
    "The county reused a survey from 2011.",
    "Council tax covers half.",
    "A water levy covers the rest.",
    "Nobody asked the ferry operators.",
  ]);
  await expect(panel.getByRole("listitem")).toHaveCount(2);
  await expect(panel.locator("blockquote")).toHaveText("Nobody asked the ferry operators.");

  await page.getByTestId(articleTextPanelTestIds.searchInput).fill("water levy");

  await expect(page.getByTestId(articleTextPanelTestIds.matchCount)).toHaveText("1/1");
  await expect(page.getByTestId(articleTextPanelTestIds.match)).toHaveText("water levy");
  await expect(page.getByTestId(articleTextPanelTestIds.match)).toBeInViewport();
});
