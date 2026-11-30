import test from "node:test";
import assert from "node:assert/strict";
import { musicSegmentsOf } from "./musicSegmentsOf.js";

const segment = (seconds: number, words: number, confidence?: number) => ({
  startMs: 0,
  endMs: seconds * 1000,
  text: Array.from({ length: words }, () => "word").join(" "),
  ...(confidence === undefined ? {} : { confidence }),
});

test("slow, unsure words are heard as music, as on the measured reels", () => {
  assert.deepEqual(musicSegmentsOf([segment(45, 4, -0.95), segment(22, 14, -0.41)]), [0, 1]);
});

test("talk is never music: sure, or at a talking pace", () => {
  assert.deepEqual(musicSegmentsOf([segment(25, 71, -0.03), segment(1, 4, -0.47), segment(20, 10, -0.2)]), []);
});

test("a transcriber that gives no confidence marks nothing", () => {
  assert.deepEqual(musicSegmentsOf([segment(45, 4)]), []);
});
