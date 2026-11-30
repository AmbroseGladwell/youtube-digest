const OVERVIEW_ID = "9f1c2e7a-5d3b-4f8e-9a1b-2c3d4e5f6a7b";
const TOPIC_ID = "3b7d4c21-8e6f-4a52-9c0d-1e2f3a4b5c6d";
const SIMILAR_OVERVIEW_ID = "c4a9f0d2-7b31-4e68-8f5a-0d1c2b3a4e5f";

const version1 = {
  id: OVERVIEW_ID,
  video: {
    id: "kQu7vN2wLpE",
    url: "https://www.youtube.com/watch?v=kQu7vN2wLpE",
    title: "The only kettlebell swing tutorial you need",
    channel: "Strength Practice",
    description: "A long walk through the hinge, the float, and the three faults that cause most back pain.",
  },
  savedAt: "2026-01-04T09:30:00.000Z",
  savedNote: "Watch again before the next session.",
  inOneLine: "A careful breakdown of the hip hinge behind a heavy kettlebell swing.",
  coreClaim:
    "The swing is a hinge rather than a squat, and the float at the top is produced by the hips snapping shut rather than by the arms lifting the bell.",
  thin: false,
  keyPoints: [
    "The bell is thrown backwards between the legs, not lowered in front of them.",
    "The top of the swing is a standing plank held for a fraction of a second.",
    "Most back pain in the swing comes from squatting it rather than hinging it.",
  ],
  topicIds: [TOPIC_ID],
  tags: ["kettlebell", "hip-hinge", "technique"],
  verdict: {
    novelty: "novel",
    dubious: true,
    reasoning:
      "The hinge cueing is genuinely better than the usual version, but the claim about spinal decompression is asserted rather than sourced.",
    similarTo: [{ overviewId: SIMILAR_OVERVIEW_ID, title: "Hinge before you load" }],
  },
  selling: {
    type: "own_paid_product",
    detail: "A paid programme is pitched twice, once mid-video and once at the end.",
    compromisesContent: false,
  },
  howToApply: {
    items: ["Film one set from the side before changing anything.", "Drop the weight until the float happens without pulling."],
  },
  watchAnyway: {
    answer: "partial",
    reason: "The fault-finding section is worth seeing in motion; the rest is in this note.",
    range: { startMs: 412000, endMs: 658000 },
  },
};

const version2 = {
  ...version1,
  video: {
    ...version1.video,
    durationMs: null,
    publishedAt: null,
    thumbnailUrl: null,
  },
  schemaVersion: 2,
};

const { savedNote: _renamedToCaptureReason, ...version2WithoutTheOldKey } = version2;

const version3 = {
  ...version2WithoutTheOldKey,
  captureReason: version2.savedNote,
  schemaVersion: 3,
};

const version4 = {
  ...version3,
  chapters: null,
  schemaVersion: 4,
};

const version5 = {
  ...version4,
  keyPoints: version4.keyPoints.map((text) => ({ text, range: null })),
  verdict: { ...version4.verdict, novelty: "common_knowledge", standsOut: null },
  schemaVersion: 5,
};

const version6 = {
  ...version5,
  verdict: { ...version5.verdict, dubiousClaims: null },
  schemaVersion: 6,
};

const version7 = {
  ...version6,
  fromPlaylist: null,
  schemaVersion: 7,
};

const version8 = {
  ...version7,
  schemaVersion: 8,
};

const version9 = {
  ...version8,
  madeOn: null,
  schemaVersion: 9,
};

const { video: _movedToSource, ...version9WithoutTheOldKey } = version9;

const version10 = {
  ...version9WithoutTheOldKey,
  source: { ...version9.video, kind: "youtube" },
  schemaVersion: 10,
};

const version11 = {
  ...version10,
  article: null,
  schemaVersion: 11,
};

const version12 = {
  ...version11,
  recipe: null,
  schemaVersion: 12,
};

const version13 = {
  ...version12,
  schemaVersion: 13,
};

const version14 = {
  ...version13,
  schemaVersion: 14,
};

const version15 = {
  ...version14,
  bigPicture: null,
  schemaVersion: 15,
};

const version16 = {
  ...version15,
  schemaVersion: 16,
};

const version17 = {
  ...version16,
  sourceSteps: null,
  schemaVersion: 17,
};

const version18 = {
  ...version17,
  schemaVersion: 18,
};

const version19 = {
  ...version18,
  followUpQuestions: null,
  schemaVersion: 19,
};

const version20 = {
  ...version19,
  schemaVersion: 20,
};

const version21 = {
  ...version20,
  schemaVersion: 21,
};

// Curated, not harvested, so every field at each version is exercised (docs/features/record-migrations.md).
export const OVERVIEW_CORPUS: ReadonlyMap<number, unknown> = new Map<number, unknown>([
  [1, version1],
  [2, version2],
  [3, version3],
  [4, version4],
  [5, version5],
  [6, version6],
  [7, version7],
  [8, version8],
  [9, version9],
  [10, version10],
  [11, version11],
  [12, version12],
  [13, version13],
  [14, version14],
  [15, version15],
  [16, version16],
  [17, version17],
  [18, version18],
  [19, version19],
  [20, version20],
  [21, version21],
]);
