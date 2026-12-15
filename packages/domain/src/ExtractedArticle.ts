import { z } from "zod";
import { PageLink } from "./ArticleLink.js";
import { ParagraphKind } from "./ParagraphKind.js";
import { Recipe } from "./Recipe.js";

export const ArticleSection = z.object({
  // Null for the text before an article's first heading.
  heading: z.string().nullable(),
  // The heading's own id on the page, where it has one (docs/features/article-extraction.md).
  anchor: z.string().nullable(),
  // Absent from devices that predate kept article text (docs/features/article-text.md).
  level: z.number().int().min(1).max(6).nullish(),
  text: z.string().min(1),
  kinds: z.array(ParagraphKind).optional(),
  // Defaulted for devices that predate links (docs/features/article-resources.md).
  links: z.array(PageLink).default([]),
});
export type ArticleSection = z.infer<typeof ArticleSection>;

// Only on a page whose declared recipe is marked not free: docs/features/recipe-notes.md, "What counts as a recipe page".
export const HiddenRecipe = z.enum(["shown", "withheld"]);
export type HiddenRecipe = z.infer<typeof HiddenRecipe>;

export const ExtractedArticle = z.object({
  url: z.url(),
  title: z.string().min(1),
  siteName: z.string().nullable(),
  author: z.string().nullable(),
  publishedAt: z.iso.datetime().nullable(),
  language: z.string().nullable(),
  // Never one an https page could not show (docs/features/article-extraction.md).
  imageUrl: z.url().nullable(),
  sections: z.array(ArticleSection).min(1),
  wordCount: z.number().int().positive(),
  // Defaulted for devices that predate recipes (docs/features/recipe-notes.md).
  recipe: Recipe.nullable().default(null),
  hiddenRecipe: HiddenRecipe.optional(),
  // The feed its page names, read by our server only: docs/features/followed-feeds.md, "The quiet offers".
  feedUrl: z.url().nullish(),
});
export type ExtractedArticle = z.infer<typeof ExtractedArticle>;
