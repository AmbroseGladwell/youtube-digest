import { describe, expect, it } from "vitest";
import { socialSource } from "@overview/domain";
import { makeOverview } from "../../overviews/types/OverviewFactory.testHelper.js";
import { libraryKindsOf } from "./libraryKindsOf.js";

describe("libraryKindsOf", () => {
  it("is the medium alone for an overview that isn't a recipe", () => {
    expect(libraryKindsOf(makeOverview())).toEqual(["video"]);
  });

  it("is the medium and Recipe for a recipe", () => {
    expect(libraryKindsOf(makeOverview({ recipe: {} as never }))).toEqual(["video", "recipe"]);
  });

  it("is Post for a photo or text post, and Video for a reel", () => {
    const reel = socialSource({
      platform: "facebook",
      id: "1535600000000001",
      url: "https://www.facebook.com/reel/1535600000000001",
      handle: null,
      authorName: "Windowsill Garden",
      description: "Basil care",
      media: "video",
      durationSeconds: 8,
      coverUrl: null,
      postedAt: null,
    });
    expect(libraryKindsOf({ source: { ...reel, media: "text", durationMs: null }, recipe: null })).toEqual(["post"]);
    expect(libraryKindsOf({ source: { ...reel, media: "photo", durationMs: null }, recipe: {} as never })).toEqual(["post", "recipe"]);
    expect(libraryKindsOf({ source: reel, recipe: null })).toEqual(["video"]);
  });
});
