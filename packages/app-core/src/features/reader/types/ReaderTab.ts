export const READER_TABS = ["Overview", "Transcript", "Article", "Chapters"] as const;
export type ReaderTab = (typeof READER_TABS)[number];

export const VIDEO_TABS: readonly ReaderTab[] = ["Overview", "Transcript", "Chapters"];

export const UNCHAPTERED_VIDEO_TABS: readonly ReaderTab[] = ["Overview", "Transcript"];

// A short clip's note is made with no chapters; a note from before chapters keeps the tab to say so.
export const timedSourceTabs = (chapterCount: number | null, recipe: boolean): readonly ReaderTab[] =>
  chapterCount === 0 || (recipe && chapterCount === null) ? UNCHAPTERED_VIDEO_TABS : VIDEO_TABS;

// A page saved before its text was kept (OV-432) shows no Article tab; one chapter is no list to choose from.
export const webPageTabs = (hasText: boolean, chapterCount: number): readonly ReaderTab[] => [
  "Overview",
  ...(hasText ? (["Article"] as const) : []),
  ...(chapterCount > 1 ? (["Chapters"] as const) : []),
];
