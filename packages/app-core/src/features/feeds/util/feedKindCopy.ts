import type { FeedEntryKind, FeedKind } from "@overview/domain";
import type { StrokeIconName } from "../../../components/shared/StrokeIcon/StrokeIcon.js";

// Always in words, never an icon alone: docs/features/followed-feeds.md, "Decisions".
export const FEED_KIND_LABEL: Record<FeedKind, string> = {
  podcast: "Podcast",
  youTubeChannel: "YouTube channel",
  blog: "Blog",
};

export const FEED_KIND_ICON: Record<FeedKind, StrokeIconName> = {
  podcast: "mic",
  youTubeChannel: "youTube",
  blog: "rss",
};

export interface FeedNoun {
  one: string;
  many: string;
}

export const FEED_KIND_NOUN: Record<FeedKind, FeedNoun> = {
  podcast: { one: "episode", many: "episodes" },
  youTubeChannel: { one: "video", many: "videos" },
  blog: { one: "post", many: "posts" },
};

export const ENTRY_KIND_LABEL: Record<FeedEntryKind, string> = {
  episode: "Episode",
  video: "Video",
  article: "Post",
};
