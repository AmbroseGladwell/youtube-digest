import type { VideoId } from "./Brands.js";
import type { ExtractedArticle } from "./ExtractedArticle.js";
import type { ParagraphKind } from "./ParagraphKind.js";
import type { ArticleTextSection, StoredArticleText } from "./StoredArticleText.js";

const kindAt = (kinds: ParagraphKind[] | undefined, count: number, index: number): ParagraphKind =>
  kinds?.length === count ? kinds[index]! : "paragraph";

// Splits as articleParagraphs does, so a paragraph's number is the one the overview cites.
export const articleTextOf = (article: ExtractedArticle, key: VideoId, fetchedAt: Date): StoredArticleText => {
  let next = 0;
  const sections = article.sections.map(({ heading, level, anchor, text, kinds }): ArticleTextSection => {
    const blocks = text.split("\n\n");
    return {
      heading,
      level: level ?? null,
      anchor,
      paragraphs: blocks.map((block, index) => ({ number: next++, kind: kindAt(kinds, blocks.length, index), text: block })),
    };
  });
  return { videoId: key, kind: "article", sections, fetchedAt: fetchedAt.toISOString() };
};
