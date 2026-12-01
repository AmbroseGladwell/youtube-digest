import type { StoredArticleText, VideoId } from "@overview/domain";

export type ArticleTextFault = "another-page" | "not-a-page" | "no-words";

const isPageKey = (key: string): boolean => key.startsWith("web:");

export const articleTextFault = (text: StoredArticleText, key: VideoId): ArticleTextFault | null => {
  if (text.videoId !== key) {
    return "another-page";
  }
  if (!isPageKey(key)) {
    return "not-a-page";
  }
  const paragraphs = text.sections.flatMap((section) => section.paragraphs);
  return paragraphs.every((paragraph) => paragraph.text.trim() === "") ? "no-words" : null;
};
