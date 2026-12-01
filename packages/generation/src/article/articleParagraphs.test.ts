import test from "node:test";
import assert from "node:assert/strict";
import { articleTextOf, ExtractedArticle, VideoId } from "@overview/domain";
import { articleParagraphs } from "./articleParagraphs.js";

const ARTICLE = ExtractedArticle.parse({
  url: "https://home.example.org/server",
  title: "Setting up a home server",
  siteName: null,
  author: null,
  publishedAt: null,
  language: null,
  imageUrl: null,
  sections: [
    { heading: null, anchor: null, text: "A spare laptop is enough.\n\nIt can stay on all day." },
    { heading: "What you need", anchor: "you-need", text: "A machine.\n\nA cable.\n\nPatience." },
    { heading: "After", anchor: null, text: "Keep it updated." },
  ],
  wordCount: 120,
});

test("the kept text numbers each paragraph as the model was shown it, so a cited paragraph is the kept one", () => {
  const kept = articleTextOf(ARTICLE, VideoId.parse("web:0123456789abcdef0123456789abcdef"), new Date());
  const keptParagraphs = kept.sections.flatMap(({ heading, paragraphs }) => paragraphs.map((paragraph) => ({ ...paragraph, heading })));

  assert.deepEqual(
    keptParagraphs.map(({ number, text, heading }) => ({ index: number, text, heading })),
    articleParagraphs(ARTICLE).map(({ index, text, heading }) => ({ index, text, heading })),
  );
});
