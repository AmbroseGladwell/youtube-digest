import type { ChatSourceKind } from "@overview/domain";

export interface ChatWords {
  noun: string;
  notCovered: string;
  answersFrom: string;
}

const NOT_FROM_RECIPE = "Not from the recipe";

// An article, post or recipe page with no text kept is answered from its overview alone, so its labels say so (OV-320, OV-432).
export const chatWords = (about: ChatSourceKind, textKept = false): ChatWords =>
  textKept && (about === "article" || about === "recipe") ? KEPT_TEXT_WORDS[about] : OVERVIEW_WORDS[about];

const KEPT_TEXT_WORDS: Record<"article" | "recipe", ChatWords> = {
  article: {
    noun: "article",
    notCovered: "Not from the article",
    answersFrom: "Answers come from the article and its overview, with the paragraphs they’re from.",
  },
  recipe: {
    noun: "recipe",
    notCovered: NOT_FROM_RECIPE,
    answersFrom: "Answers come from the recipe page and its overview, with the paragraphs they’re from.",
  },
};

const OVERVIEW_WORDS: Record<ChatSourceKind, ChatWords> = {
  video: { noun: "video", notCovered: "Not from the video", answersFrom: "Answers come from the video, with the moments they’re from." },
  episode: {
    noun: "episode",
    notCovered: "Not from the episode",
    answersFrom: "Answers come from the episode, with the moments they’re from.",
  },
  article: {
    noun: "article",
    notCovered: "Not from the overview of this article",
    answersFrom: "Answers come from the overview, not the whole article.",
  },
  post: {
    noun: "post",
    notCovered: "Not from the overview of this post",
    answersFrom: "Answers come from the overview of the post.",
  },
  recipe: {
    noun: "recipe",
    notCovered: NOT_FROM_RECIPE,
    answersFrom: "Answers come from the recipe and its overview, not the whole page.",
  },
};
