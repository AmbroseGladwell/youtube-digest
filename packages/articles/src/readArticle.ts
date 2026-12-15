import { isProbablyReaderable, Readability } from "@mozilla/readability";
import { canonicalArticleUrl, wordCount, type ArticleRead } from "@overview/domain";
import { articleMetadata } from "./articleMetadata.js";
import { articleSections } from "./articleSections.js";
import { pageRecipe } from "./pageRecipe.js";

const FEWEST_WORDS_IN_AN_ARTICLE = 100;
const MOST_WORDS_IN_A_PAYWALL_TEASER = 400;
const FEWEST_WORDS_TO_READ_WITHOUT_MARKUP = 500;
const MOST_WORDS_PER_SENTENCE_OF_PROSE = 60;

const ANCHORED_HEADINGS = ":is(h1, h2, h3, h4, h5, h6):is([id], :has([id]))";

// Why: docs/features/article-extraction.md, "Headings Readability drops".
const cloneForReadability = (document: Document): Document => {
  const clone = document.cloneNode(true) as Document;
  for (const heading of clone.querySelectorAll(ANCHORED_HEADINGS)) {
    heading.removeAttribute("class");
  }
  return clone;
};

const wordsPerSentence = (text: string): number => wordCount(text) / Math.max(text.match(/[.!?]["”’)]?(\s|$)/g)?.length ?? 1, 1);

// Readability takes the document apart as it reads, and this one is the page in the reader's tab.
export const readArticle = (document: Document, pageUrl: string): ArticleRead => {
  const metadata = articleMetadata(document, pageUrl);
  const parsed = new Readability(cloneForReadability(document)).parse();
  const body = document.implementation.createHTMLDocument("").body;
  body.innerHTML = parsed?.content ?? "";
  const { found, hiddenRecipe } = pageRecipe(document);
  const recipe = found?.recipe ?? null;
  const recipeNamesThePage = found !== null && !metadata.isDeclaredArticle;
  const written = articleSections(body, parsed?.title ?? "", pageUrl);
  const sections =
    written.length === 0 && recipe !== null
      ? [{ heading: null, anchor: null, text: recipe.steps.map(({ text }) => text).join(" "), links: [] }]
      : written;
  const words = sections.reduce((total, { text }) => total + wordCount(text), 0);

  if (metadata.declaredPaywalled && words < MOST_WORDS_IN_A_PAYWALL_TEASER) {
    return { status: "failed", reason: "paywalled", shownWords: words, siteName: metadata.siteName ?? parsed?.siteName ?? null };
  }
  const isMostlyProse =
    words >= FEWEST_WORDS_TO_READ_WITHOUT_MARKUP && wordsPerSentence(body.textContent ?? "") <= MOST_WORDS_PER_SENTENCE_OF_PROSE;
  const looksLikeAnArticle = recipe !== null || metadata.isDeclaredArticle || isProbablyReaderable(document) || isMostlyProse;
  const title = (recipeNamesThePage ? found.name : null) ?? (parsed?.title?.trim() || document.title.trim());
  if (!looksLikeAnArticle || (words < FEWEST_WORDS_IN_AN_ARTICLE && recipe === null) || title === "") {
    return { status: "failed", reason: "nothing-readable" };
  }

  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null;
  return {
    status: "read",
    article: {
      url: canonicalArticleUrl(pageUrl, canonical),
      title,
      siteName: metadata.siteName ?? parsed?.siteName ?? null,
      author: (recipeNamesThePage ? found.author : null) ?? metadata.author ?? parsed?.byline ?? null,
      publishedAt: metadata.publishedAt,
      language: document.documentElement.getAttribute("lang") || parsed?.lang || null,
      imageUrl: metadata.imageUrl,
      sections,
      wordCount: words,
      recipe,
      ...(hiddenRecipe === null ? {} : { hiddenRecipe }),
    },
  };
};
