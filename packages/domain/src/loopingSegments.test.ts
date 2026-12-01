import test from "node:test";
import assert from "node:assert/strict";
import { loops, withoutLoops } from "./loopingSegments.js";

const stuck = Array.from({ length: 40 }, () => "que é").join(" ");
const talk =
  "Most people start their first run far too fast, and by the second kilometre they are out of breath and walking, so slow down until you can hold a conversation.";

test("one phrase said over and over loops", () => {
  assert.equal(loops(stuck), true);
  assert.equal(loops(`${Array.from({ length: 8 }, () => "let it go,").join(" ")}`), true);
});

test("ordinary talk, a short repeat, and a chorus inside talk don't", () => {
  assert.equal(loops(talk), false);
  assert.equal(loops("no no no no no"), false);
  assert.equal(loops(`${talk} Let it go, let it go, let it go.`), false);
});

test("looping segments are dropped and counted", () => {
  const segments = [
    { startMs: 0, endMs: 4000, text: talk },
    { startMs: 4000, endMs: 30_000, text: stuck },
  ];
  assert.deepEqual(withoutLoops(segments), { kept: [segments[0]], looping: 1 });
});
