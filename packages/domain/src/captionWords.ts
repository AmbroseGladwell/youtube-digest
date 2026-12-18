import { wordCount } from "./wordCount.js";

const HASHTAG = /#[\p{L}\p{N}_]+/gu;
const MENTION = /@[\p{L}\p{N}_.]+/gu;
const LINK = /\bhttps?:\/\/\S+|\bwww\.\S+/giu;
const BOILERPLATE =
  /\b(?:(?:full\s+)?(?:recipe|link|links|details|info)\s+(?:is\s+)?(?:in|on)\s+(?:my|the)\s+(?:bio|profile)|link\s+in\s+bio)\b/giu;
const PICTOGRAPH = /(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u{FE0F}|\u{200D}|\u{20E3})+/gu;
const NO_LETTERS = /^[^\p{L}\p{N}]+$/u;

export const withoutCaptionClutter = (text: string): string =>
  text.replace(LINK, " ").replace(HASHTAG, " ").replace(MENTION, " ").replace(BOILERPLATE, " ").replace(PICTOGRAPH, " ");

// What a caption says once its tags, mentions, links and boilerplate are gone: docs/features/social-posts.md, "Counting the caption".
export const cleanedCaption = (caption: string): string =>
  withoutCaptionClutter(caption)
    .split(/\s+/)
    .filter((token) => token !== "" && !NO_LETTERS.test(token))
    .join(" ");

export const captionWords = (caption: string): number => wordCount(cleanedCaption(caption));
