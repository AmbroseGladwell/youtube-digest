import { describe, expect, it } from "vitest";
import { ARTICLE_PARAGRAPH_STATE, articleParagraphFromLocation } from "./articleParagraphFromLocation.js";

describe("articleParagraphFromLocation", () => {
  it("reads the paragraph another chat's answer cited, the first one included", () => {
    expect(articleParagraphFromLocation({ [ARTICLE_PARAGRAPH_STATE]: 12 })).toBe(12);
    expect(articleParagraphFromLocation({ [ARTICLE_PARAGRAPH_STATE]: 0 })).toBe(0);
  });

  it("has no paragraph without one, or with anything that isn't a paragraph number", () => {
    expect(articleParagraphFromLocation(null)).toBeNull();
    expect(articleParagraphFromLocation({ libraryView: "" })).toBeNull();
    expect(articleParagraphFromLocation({ [ARTICLE_PARAGRAPH_STATE]: "12" })).toBeNull();
    expect(articleParagraphFromLocation({ [ARTICLE_PARAGRAPH_STATE]: 1.5 })).toBeNull();
  });
});
