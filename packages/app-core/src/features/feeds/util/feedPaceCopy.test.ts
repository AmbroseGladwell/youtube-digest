import { describe, expect, it } from "vitest";
import { FEED_KIND_NOUN } from "./feedKindCopy.js";
import { paceMenuLine, paceSummary } from "./feedPaceCopy.js";

describe("a feed's pace copy uses the source's own noun", () => {
  it("names what each pace makes, in the menu", () => {
    const episodes = FEED_KIND_NOUN.podcast;
    expect(paceMenuLine("asTheyCome", episodes)).toBe("New episodes become overviews as they arrive.");
    expect(paceMenuLine("fiveADay", episodes)).toBe("Up to 5 new episodes a day become overviews.");
    expect(paceMenuLine("oneADay", episodes)).toBe("1 new episode a day becomes an overview.");
    expect(paceMenuLine("whenChosen", FEED_KIND_NOUN.blog)).toBe(
      "New posts wait in your queue and only become overviews when you choose them.",
    );
  });

  it("follows pace and order in the summary, and never promises freshness", () => {
    expect(paceSummary("whenChosen", "newestFirst", FEED_KIND_NOUN.youTubeChannel)).toBe(
      "Each one waits in your queue, newest first, and only becomes an overview when you make it. Checked when you open the app.",
    );
    expect(paceSummary("asTheyCome", "oldestFirst", FEED_KIND_NOUN.youTubeChannel)).toBe(
      "Each new video becomes an overview as it arrives, oldest first, and counts toward your month. Checked when you open the app.",
    );
  });
});
