import { describe, expect, it } from "vitest";
import type { StoredTranscript } from "@overview/domain";
import { musicHeardProps } from "./musicHeardProps.js";

const transcript = (musicSegments?: number[]): StoredTranscript => ({
  videoId: "instagram:DAbCdEfGh12" as StoredTranscript["videoId"],
  segments: [
    { startMs: 0, endMs: 2000, text: "Here is the trick." },
    { startMs: 2000, endMs: 47_000, text: "Go like a heart" },
  ],
  generated: true,
  fetchedAt: "2026-11-30T09:00:00.000Z",
  ...(musicSegments === undefined ? {} : { musicSegments }),
});

describe("musicHeardProps", () => {
  it("counts the lines and words heard as music, never the words", () => {
    expect(musicHeardProps(transcript([1]))).toEqual({ segments: 2, musicSegments: 1, words: 8, musicWords: 4 });
  });

  it("counts none for a transcript with nothing marked", () => {
    expect(musicHeardProps(transcript())).toMatchObject({ musicSegments: 0, musicWords: 0 });
  });
});
