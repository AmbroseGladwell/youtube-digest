import test from "node:test";
import assert from "node:assert/strict";
import { spokenSegments } from "./spokenSegments.js";

const segments = [
  { startMs: 0, endMs: 2000, text: "Here is the trick." },
  { startMs: 2000, endMs: 40_000, text: "Go like a heart" },
  { startMs: 40_000, endMs: 42_000, text: "Fold it twice." },
];

test("segments heard as music are left out of what was said", () => {
  assert.deepEqual(
    spokenSegments({ segments, musicSegments: [1] }).map((segment) => segment.text),
    ["Here is the trick.", "Fold it twice."],
  );
});

test("a transcript with none marked, or from before marking, is all said", () => {
  assert.equal(spokenSegments({ segments }).length, 3);
  assert.equal(spokenSegments({ segments, musicSegments: [] }).length, 3);
});
