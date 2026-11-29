import test from "node:test";
import assert from "node:assert/strict";
import { captionWords, cleanedCaption } from "./captionWords.js";

test("a caption of hashtags and mentions has no words to write from", () => {
  const tags = Array.from({ length: 30 }, (_, i) => `#tag${i}`).join(" ");
  assert.equal(captionWords(`${tags} @friend @another.one 🔥🔥🔥`), 0);
});

test("the words around tags, mentions, links and emoji still count", () => {
  assert.equal(cleanedCaption("Fold the egg whites in gently 🥚✨ @chef #baking https://example.com/r"), "Fold the egg whites in gently");
});

test("link-in-bio boilerplate is not counted", () => {
  assert.equal(captionWords("Full recipe in my bio! Link in bio 👇"), 0);
  assert.equal(captionWords("Tomato soup. Full recipe in my bio"), 2);
  assert.equal(captionWords("Recipe on the profile"), 0);
});

test("a hashtag inside a sentence leaves the sentence's other words", () => {
  assert.equal(captionWords("Three #easy dinners for a busy week"), 6);
});

test("numbers and amounts count as words", () => {
  assert.equal(captionWords("200g flour, 2 eggs, 1 tsp salt"), 7);
});
