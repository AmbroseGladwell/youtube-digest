import { describe, expect, it } from "vitest";
import { webPageTabs } from "./ReaderTab.js";

describe("webPageTabs", () => {
  it("shows the Article tab beside the overview only when the page's text was kept", () => {
    expect(webPageTabs(true, 4)).toEqual(["Overview", "Article", "Chapters"]);
    expect(webPageTabs(false, 4)).toEqual(["Overview", "Chapters"]);
  });

  it("shows no Chapters tab for one chapter or a recipe page, and only the overview with neither", () => {
    expect(webPageTabs(true, 1)).toEqual(["Overview", "Article"]);
    expect(webPageTabs(false, 0)).toEqual(["Overview"]);
  });
});
