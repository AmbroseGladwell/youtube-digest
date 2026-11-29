import { describe, expect, it } from "vitest";
import { makeOverview, makeSocialOverview, makeTikTokOverview } from "../../overviews/types/OverviewFactory.testHelper.js";
import { clipWordProps } from "./clipWordProps.js";

describe("clipWordProps", () => {
  it("says a reel took its words from what was said and its cleaned caption", () => {
    expect(clipWordProps(makeSocialOverview(), "Water from below, pinch the top. #basil @garden")).toEqual({
      wordSource: "transcript+caption",
      captionWords: 6,
    });
  });

  it("says a TikTok with a caption of tags only took its words from what was said", () => {
    expect(clipWordProps(makeTikTokOverview(), "#fyp #cooking")).toEqual({ wordSource: "transcript", captionWords: 0 });
  });

  it("says a photo post's words are the post's text", () => {
    const photo = makeSocialOverview();
    const source = { ...photo.source, media: "photo" } as typeof photo.source;
    expect(clipWordProps({ ...photo, source }, "Two cups of basil")).toMatchObject({ wordSource: "post-text" });
  });

  it("says nothing for a YouTube video", () => {
    expect(clipWordProps(makeOverview(), "A description")).toEqual({});
  });
});
