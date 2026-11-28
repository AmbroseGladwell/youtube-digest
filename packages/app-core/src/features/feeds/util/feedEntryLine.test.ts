import { describe, expect, it } from "vitest";
import { entryLength, feedEntryLine } from "./feedEntryLine.js";

describe("feedEntryLine", () => {
  it("says an entry's kind, date and length, leaving out what the feed doesn't give", () => {
    expect(feedEntryLine({ kind: "episode", publishedAt: "2026-11-24T09:00:00.000Z", durationSeconds: 3480 })).toBe(
      "Episode · 24 Nov · 58 min",
    );
    expect(feedEntryLine({ kind: "article", publishedAt: "2026-11-25T09:00:00.000Z", durationSeconds: null })).toBe("Post · 25 Nov");
    expect(feedEntryLine({ kind: "video", publishedAt: null, durationSeconds: null })).toBe("Video");
  });

  it("writes hours and minutes in full", () => {
    expect([entryLength(4320), entryLength(3600), entryLength(20)]).toEqual(["1 hr 12 min", "1 hr", "1 min"]);
  });
});
