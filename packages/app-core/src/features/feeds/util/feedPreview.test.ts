import { describe, expect, it } from "vitest";
import { SourceKey } from "@overview/domain";
import { makeFeedEntry, makeFeedSnapshot } from "../types/FeedFactory.testHelper.js";
import { feedPreview } from "./feedPreview.js";

const day = (n: number) => `2026-11-${String(n).padStart(2, "0")}T09:00:00.000Z`;

describe("feedPreview", () => {
  it("counts the feed and what's already held, and offers the newest not yet held", () => {
    const entries = Array.from({ length: 12 }, (_, index) => makeFeedEntry(`ep-${index + 1}`, day(index + 1)));
    const keyed = entries.map((entry) => ({ entry, sourceKey: SourceKey.parse(entry.id), url: entry.pageUrl! }));

    const preview = feedPreview(makeFeedSnapshot(entries), keyed, new Set(["ep-12"]));

    expect([preview.inFeed, preview.onlyTheLatest, preview.held]).toEqual([12, false, 1]);
    expect(preview.latest.map(({ id }) => id)).toEqual(["ep-12", "ep-11", "ep-10"]);
    expect(preview.backfill.map(({ entry }) => entry.id)).toEqual([
      "ep-11",
      "ep-10",
      "ep-9",
      "ep-8",
      "ep-7",
      "ep-6",
      "ep-5",
      "ep-4",
      "ep-3",
      "ep-2",
    ]);
  });

  it("calls a channel's feed, or a full stored copy, only its latest", () => {
    const entries = [makeFeedEntry("v", day(1), { kind: "video" })];
    expect(feedPreview(makeFeedSnapshot(entries, { kind: "youTubeChannel" }), [], new Set()).onlyTheLatest).toBe(true);
  });
});
