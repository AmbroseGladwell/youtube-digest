import test from "node:test";
import assert from "node:assert/strict";
import { saysTooLittle } from "./transcriptBudget.js";

const said = (words: number) => [{ text: Array.from({ length: words }, () => "word").join(" ") }];
const caption = (words: number) => `${Array.from({ length: words }, () => "step").join(" ")} #tag @someone 🌿`;

test("too little said passes once the caption's words make up the rest", () => {
  assert.equal(saysTooLittle(said(10), caption(19)), true);
  assert.equal(saysTooLittle(said(10), caption(20)), false);
});

test("a caption alone can carry it, and its tags and mentions never count", () => {
  assert.equal(saysTooLittle([], caption(30)), false);
  assert.equal(saysTooLittle(said(29), "#one #two #three @four 🔥"), true);
});
