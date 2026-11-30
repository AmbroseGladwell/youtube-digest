import { captionWords, SOCIAL_PLATFORM_NAME, type SocialMedia, type SocialPlatform, type SocialReadFailure } from "@overview/domain";
import type { SocialStop } from "../useSocialLink.js";
import type { ArticleFailureCopy } from "./articleFailureCopy.js";

const NOTHING_USED = "Nothing was used.";
const TRY_ANOTHER = "Try another link";

// As TikTok's (130l–130n): says what happened, never names the vendor, ends "Nothing was used."
export const socialLinkFailureCopy = (reason: SocialReadFailure | "unreachable", platform: SocialPlatform | null): ArticleFailureCopy => {
  const name = platform === null ? "Instagram and Facebook" : SOCIAL_PLATFORM_NAME[platform];
  switch (reason) {
    case "unavailable":
      return { title: "This post is private or has been removed", body: NOTHING_USED, way: "tryAnother", wayLabel: TRY_ANOTHER };
    case "blocked":
      return {
        title: `${name} didn’t let us read this one`,
        body: `Try again in a while. ${NOTHING_USED}`,
        way: "tryAgain",
        wayLabel: "Try again",
      };
    case "not-a-post":
      return {
        title: "That’s not a post",
        body: `Paste a link to one post, reel or video. ${NOTHING_USED}`,
        way: "tryAnother",
        wayLabel: TRY_ANOTHER,
      };
    case "unreadable":
      return { title: "We couldn’t read this post", body: NOTHING_USED, way: "tryAnother", wayLabel: TRY_ANOTHER };
    default:
      return {
        title: `${name} links aren’t working right now`,
        body: `Try again later. Links from YouTube, TikTok, web pages and podcasts still work. ${NOTHING_USED}`,
        way: "tryAnother",
        wayLabel: TRY_ANOTHER,
      };
  }
};

export type ReelStop = Exclude<SocialStop, "too-few-words"> | "song";

export interface StoppedPost {
  media: SocialMedia;
  description: string;
}

// What the caption had, said only as code found it (design 434e).
const captionHad = (description: string): string => {
  if (captionWords(description) > 0) {
    return "the caption has only a few words";
  }
  if (description.trim() === "") {
    return "there’s no caption";
  }
  return description.includes("#") ? "the caption is mostly hashtags" : "the caption has no words to go on";
};

const NEITHER_ENOUGH = "Neither the video nor its caption has enough to go on";

const REEL_TITLE: Record<ReelStop, string> = {
  "no-words": NEITHER_ENOUGH,
  "no-speech": NEITHER_ENOUGH,
  song: "This reel is a song, and its caption is too short",
};

const REEL_OPENING: Record<ReelStop, string> = {
  "no-words": "There’s no speech in the video",
  "no-speech": "There’s hardly any speech in the video",
  song: "Songs don’t give us anything to make an overview from",
};

const stopped = (title: string, body: string): ArticleFailureCopy => ({ title, body, way: "tryAnother", wayLabel: TRY_ANOTHER });

// Neither the audio nor the caption had enough: Instagram and Facebook only (design 434e).
export const reelStopCopy = (stop: ReelStop, description: string): ArticleFailureCopy =>
  stopped(REEL_TITLE[stop], `${REEL_OPENING[stop]}, and ${captionHad(description)}. ${NOTHING_USED}`);

export const postStopCopy = (media: SocialMedia): ArticleFailureCopy =>
  stopped(
    "There isn’t enough written in this post to go on",
    media === "text"
      ? `The post has only a few words. ${NOTHING_USED}`
      : `It’s a photo with a short caption, and we can’t read words in the image yet. ${NOTHING_USED}`,
  );

// Found before Create, never counted; comments are never read, so a post's words are its description's.
export const socialStopCopy = (stop: SocialStop, post: StoppedPost): ArticleFailureCopy =>
  stop === "too-few-words" ? postStopCopy(post.media) : reelStopCopy(stop, post.description);
