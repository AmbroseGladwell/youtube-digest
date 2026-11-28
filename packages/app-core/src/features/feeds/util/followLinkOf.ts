import { parsePodcastLink } from "@overview/domain";

const YOUTUBE_HOST = /^(www\.|m\.)?youtube\.com$/i;
const CHANNEL_PATH = /^\/(@[^/]+|channel\/UC[\w-]{22}|c\/[^/]+|user\/[^/]+)(\/(videos|featured|streams|shorts|about))?\/?$/;
const FEED_PATH = /(\/(feed|rss|atom)(\.xml)?|\.(rss|atom|xml))\/?$/i;
const FEED_HOST = /^(feeds?|rss)\./i;

// Only a link that is clearly something to follow: docs/features/followed-feeds.md, "Following from a link".
export const followLinkOf = (input: string): string | null => {
  const link = input.trim();
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  if (YOUTUBE_HOST.test(url.hostname)) {
    return CHANNEL_PATH.test(url.pathname) || url.pathname === "/feeds/videos.xml" ? link : null;
  }
  const podcast = parsePodcastLink(link)?.platform;
  if (podcast === "apple-show" || podcast === "spotify-show") {
    return link;
  }
  return FEED_HOST.test(url.hostname) || FEED_PATH.test(url.pathname) ? link : null;
};
