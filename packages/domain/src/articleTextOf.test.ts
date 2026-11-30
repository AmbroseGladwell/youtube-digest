import test from "node:test";
import assert from "node:assert/strict";
import { articleTextOf } from "./articleTextOf.js";
import { VideoId } from "./Brands.js";
import { ExtractedArticle } from "./ExtractedArticle.js";
import { KeptSourceText, isArticleText } from "./KeptSourceText.js";
import { StoredArticleText } from "./StoredArticleText.js";

const KEY = VideoId.parse("web:0123456789abcdef0123456789abcdef");
const FETCHED = new Date("2026-11-29T10:00:00.000Z");

const article = (sections: unknown[]) =>
  ExtractedArticle.parse({
    url: "https://home.example.org/server",
    title: "Setting up a home server",
    siteName: null,
    author: null,
    publishedAt: null,
    language: null,
    imageUrl: null,
    sections,
    wordCount: 120,
  });

const GUIDE = article([
  { heading: null, anchor: null, level: null, text: "Opening.\n\nSecond.", kinds: ["paragraph", "paragraph"] },
  { heading: "What you need", anchor: "you-need", level: 2, text: "A machine.\n\nA cable.", kinds: ["listItem", "listItem"] },
]);

test("paragraphs are numbered across the whole article, as the overview's generator counts them", () => {
  const text = articleTextOf(GUIDE, KEY, FETCHED);
  assert.deepEqual(
    text.sections.map(({ heading, level, anchor, paragraphs }) => [heading, level, anchor, paragraphs.map(({ number }) => number)]),
    [
      [null, null, null, [0, 1]],
      ["What you need", 2, "you-need", [2, 3]],
    ],
  );
  assert.deepEqual(text.sections[1]!.paragraphs[1], { number: 3, kind: "listItem", text: "A cable." });
  assert.equal(text.fetchedAt, "2026-11-29T10:00:00.000Z");
  assert.doesNotThrow(() => StoredArticleText.parse(text));
});

test("an article read by a device that predates kinds keeps its text as plain paragraphs", () => {
  const text = articleTextOf(article([{ heading: "Only", anchor: null, text: "One.\n\nTwo." }]), KEY, FETCHED);
  assert.deepEqual(
    text.sections[0]!.paragraphs.map(({ kind }) => kind),
    ["paragraph", "paragraph"],
  );
  assert.equal(text.sections[0]!.level, null);
});

test("kinds that don't line up with the paragraphs are not trusted", () => {
  const text = articleTextOf(article([{ heading: null, anchor: null, text: "One.\n\nTwo.", kinds: ["code"] }]), KEY, FETCHED);
  assert.deepEqual(
    text.sections[0]!.paragraphs.map(({ kind }) => kind),
    ["paragraph", "paragraph"],
  );
});

test("a record whose numbering skips or repeats is refused, since a highlight would land on the wrong paragraph", () => {
  const text = articleTextOf(GUIDE, KEY, FETCHED);
  const skipped = structuredClone(text);
  skipped.sections[1]!.paragraphs[0]!.number = 5;
  assert.equal(StoredArticleText.safeParse(skipped).success, false);
});

test("a kept row is told apart as an article's text or a timed transcript", () => {
  const articleText = KeptSourceText.parse(articleTextOf(GUIDE, KEY, FETCHED));
  assert.equal(isArticleText(articleText), true);
  const transcript = KeptSourceText.parse({
    videoId: "tL9Lw250spc",
    segments: [{ text: "Hello.", startMs: 0, endMs: 2000 }],
    generated: false,
    fetchedAt: FETCHED.toISOString(),
  });
  assert.equal(isArticleText(transcript), false);
  assert.equal("segments" in transcript, true);
});
