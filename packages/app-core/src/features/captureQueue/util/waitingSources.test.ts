import { describe, expect, it } from "vitest";
import { VideoId, type FollowedFeedCheck } from "@overview/domain";
import { makeFollowedFeed } from "../../feeds/types/FeedFactory.testHelper.js";
import { makeQueuedCapture } from "../../playlists/types/PlaylistFactory.testHelper.js";
import { feedsCheckedLine, minutesAgo, waitingSources } from "./waitingSources.js";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const feed = makeFollowedFeed();
const fromFeed = (id: string, queuedAt: string) =>
  makeQueuedCapture({
    videoId: VideoId.parse(id),
    queuedAt,
    fromPlaylist: null,
    fromFeed: { id: feed.id, kind: feed.kind, title: feed.title },
  });
const check = (overrides: Partial<FollowedFeedCheck>): FollowedFeedCheck => ({
  feedId: feed.id,
  seenEntryIds: [],
  checkedAt: "2026-11-28T11:58:00.000Z",
  ...overrides,
});

describe("waitingSources", () => {
  it("groups by source, names the kind in words, and splits what arrived since the reader last looked", () => {
    const [source, playlist] = waitingSources(
      [fromFeed("newer", "2026-11-28T10:00:00.000Z"), makeQueuedCapture(), fromFeed("older", "2026-11-20T10:00:00.000Z")],
      {
        feeds: new Map([[feed.id, { ...feed, unavailable: "gone" as const }]]),
        checks: new Map([[feed.id, check({ dropped: 3 })]]),
        lastLooked: { [feed.id]: "2026-11-27T09:00:00.000Z" },
        paceOf: () => "whenChosen",
      },
    );

    expect(source).toMatchObject({ kind: "Podcast", title: "The History Show", gone: true, dropped: 3, icon: "mic" });
    expect([source!.fresh.map(({ videoId }) => videoId), source!.earlier.map(({ videoId }) => videoId)]).toEqual([["newer"], ["older"]]);
    expect(playlist).toMatchObject({ kind: "YouTube playlist", icon: "listPlay", gone: false });
  });

  it("treats everything as earlier on a device that has never looked", () => {
    const [source] = waitingSources([fromFeed("a", "2026-11-28T10:00:00.000Z")], {
      feeds: new Map(),
      checks: new Map(),
      lastLooked: {},
      paceOf: () => "whenChosen",
    });
    expect(source!.fresh).toEqual([]);
  });
});

describe("the line about when feeds were checked", () => {
  it("says when they were checked, or that our copy answered and newer ones may be waiting", () => {
    expect(feedsCheckedLine([check({})], NOW)).toBe("Feeds checked when you opened the app, 2 minutes ago.");
    expect(feedsCheckedLine([check({ fromOurCopy: true, readAt: "2026-11-28T11:35:00.000Z" })], NOW)).toBe(
      "Feeds last read 25 minutes ago, from our copy. Newer ones may be waiting.",
    );
    expect(feedsCheckedLine([], NOW)).toBeNull();
    expect([minutesAgo("2026-11-28T12:00:00.000Z", NOW), minutesAgo("2026-11-28T09:00:00.000Z", NOW)]).toEqual(["just now", "3 hours ago"]);
  });
});
