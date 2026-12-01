import { z } from "zod";
import { VideoId } from "./Brands.js";
import { ParagraphKind } from "./ParagraphKind.js";

export const ArticleTextParagraph = z.object({
  // Counted across the whole article, as the overview's generator counts them (docs/features/article-text.md).
  number: z.number().int().nonnegative(),
  kind: ParagraphKind,
  text: z.string().min(1),
});
export type ArticleTextParagraph = z.infer<typeof ArticleTextParagraph>;

export const ArticleTextSection = z.object({
  heading: z.string().nullable(),
  level: z.number().int().min(1).max(6).nullable(),
  anchor: z.string().nullable(),
  paragraphs: z.array(ArticleTextParagraph).min(1),
});
export type ArticleTextSection = z.infer<typeof ArticleTextSection>;

const numberedInOrder = (sections: ArticleTextSection[]): boolean =>
  sections.flatMap(({ paragraphs }) => paragraphs).every(({ number }, index) => number === index);

// The reader's own copy of a page, kept beside transcripts: docs/features/article-text.md.
export const StoredArticleText = z.object({
  videoId: VideoId,
  kind: z.literal("article"),
  sections: z.array(ArticleTextSection).min(1).refine(numberedInOrder, "paragraphs are numbered 0, 1, 2… in order"),
  fetchedAt: z.iso.datetime(),
});
export type StoredArticleText = z.infer<typeof StoredArticleText>;
