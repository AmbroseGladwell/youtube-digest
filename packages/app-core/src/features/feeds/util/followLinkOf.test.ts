import { describe, expect, it } from "vitest";
import { followLinkOf } from "./followLinkOf.js";

describe("followLinkOf", () => {
  it.each([
    "https://www.youtube.com/@fieldnotesscience",
    "https://youtube.com/@fieldnotesscience/videos",
    "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv",
    "https://www.youtube.com/c/FieldNotes",
    "https://www.youtube.com/feeds/videos.xml?channel_id=UCabcdefghijklmnopqrstuv",
    "https://podcasts.apple.com/gb/podcast/the-history-show/id42",
    "https://open.spotify.com/show/3IM0lmZxpFAY7CwMuv9H4g",
    "https://feeds.megaphone.fm/historyshow",
    "https://slowmoney.substack.com/feed",
    "https://blog.example/rss.xml",
    "https://blog.example/atom",
  ])("follows %s", (link) => {
    expect(followLinkOf(`  ${link} `)).toBe(link);
  });

  it.each([
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com/playlist?list=PLabc",
    "https://podcasts.apple.com/gb/podcast/the-history-show/id42?i=1001",
    "https://open.spotify.com/episode/3IM0lmZxpFAY7CwMuv9H4g",
    "https://blog.example/",
    "https://blog.example/2026/11/a-post",
    "not a link",
    "ftp://feeds.example/rss",
  ])("makes %s as an overview, as today", (link) => {
    expect(followLinkOf(link)).toBeNull();
  });
});
