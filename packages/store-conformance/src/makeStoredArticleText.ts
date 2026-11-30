import { SourceKey, VideoId, type Overview, type StoredArticleText, type WebSource } from "@overview/domain";
import { makeOverview } from "./makeOverview.js";

const PAGE_ID = "fedcba9876543210fedcba9876543210";
const SECOND_HEADING = "Who pays";
const SECOND_ANCHOR = "who-pays";

export const ARTICLE_TEXT_KEY = VideoId.parse(`web:${PAGE_ID}`);

export const ARTICLE_TEXT_SOURCE: WebSource = {
  kind: "web",
  id: SourceKey.parse(PAGE_ID),
  url: "https://news.example.com/bridge",
  title: "Bridge repairs",
  siteName: "Example News",
  author: null,
  publishedAt: null,
  language: "en",
  imageUrl: null,
  wordCount: 2300,
};

export const makeStoredArticleText = (overrides: Partial<StoredArticleText> = {}): StoredArticleText => ({
  videoId: ARTICLE_TEXT_KEY,
  kind: "article",
  sections: [
    {
      heading: null,
      level: null,
      anchor: null,
      paragraphs: [{ number: 0, kind: "paragraph", text: "The bridge has been closed since March." }],
    },
    {
      heading: SECOND_HEADING,
      level: 2,
      anchor: SECOND_ANCHOR,
      paragraphs: [
        { number: 1, kind: "paragraph", text: "The county offered half, on one condition." },
        { number: 2, kind: "listItem", text: "The town finds the rest by spring." },
      ],
    },
  ],
  fetchedAt: new Date().toISOString(),
  ...overrides,
});

export const makeArticleTextOverview = (overrides: Partial<Overview> = {}): Overview =>
  makeOverview({
    source: ARTICLE_TEXT_SOURCE,
    chapters: null,
    article: {
      chapters: [
        { title: "The closure", summary: "Why it shut.", place: { anchor: null, quote: "The bridge" }, wordCount: 1150 },
        { title: SECOND_HEADING, summary: "How it splits.", place: { anchor: SECOND_ANCHOR, quote: "The county" }, wordCount: 1150 },
      ],
      keyPointChapters: [0, 1, null],
      readAnyway: { answer: "no", reason: "Nothing here needs the page.", leftOut: "It leaves out the interviews.", chapterIndexes: [] },
    },
    ...overrides,
  });
