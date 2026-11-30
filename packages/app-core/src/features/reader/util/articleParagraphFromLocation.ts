export const ARTICLE_PARAGRAPH_STATE = "articleParagraph";

export const articleParagraphFromLocation = (state: unknown): number | null => {
  if (typeof state !== "object" || state === null) {
    return null;
  }
  const paragraph = (state as Record<string, unknown>)[ARTICLE_PARAGRAPH_STATE];
  return typeof paragraph === "number" && Number.isInteger(paragraph) && paragraph >= 0 ? paragraph : null;
};
