import type { FeedOrder, PlaylistPace } from "@overview/domain";
import type { FeedNoun } from "./feedKindCopy.js";

// In the order the design lists them, the default first (219b).
export const FEED_PACES: readonly PlaylistPace[] = ["whenChosen", "oneADay", "fiveADay", "asTheyCome"];
export const FEED_ORDERS: readonly FeedOrder[] = ["newestFirst", "oldestFirst"];

export const FEED_ORDER_LABEL: Record<FeedOrder, string> = {
  newestFirst: "Newest first",
  oldestFirst: "Oldest first",
};

export const FEED_ORDER_MEANING: Record<FeedOrder, string> = {
  newestFirst: "The latest at the top of your queue.",
  oldestFirst: "Start from the earliest still in the feed.",
};

// The source's own noun, and what it becomes (owner, 28 Nov 2026).
export const paceMenuLine = (pace: PlaylistPace, noun: FeedNoun): string => {
  switch (pace) {
    case "whenChosen":
      return `New ${noun.many} wait in your queue and only become overviews when you choose them.`;
    case "oneADay":
      return `1 new ${noun.one} a day becomes an overview.`;
    case "fiveADay":
      return `Up to 5 new ${noun.many} a day become overviews.`;
    case "asTheyCome":
      return `New ${noun.many} become overviews as they arrive.`;
  }
};

const ORDER_IN_A_SENTENCE: Record<FeedOrder, string> = { newestFirst: "newest first", oldestFirst: "oldest first" };

export const paceSummary = (pace: PlaylistPace, order: FeedOrder, noun: FeedNoun): string => {
  const ordered = ORDER_IN_A_SENTENCE[order];
  const line = {
    whenChosen: `Each one waits in your queue, ${ordered}, and only becomes an overview when you make it.`,
    oneADay: `1 new ${noun.one} a day becomes an overview, ${ordered}, and each counts toward your month.`,
    fiveADay: `Up to 5 new ${noun.many} a day become overviews, ${ordered}, and each counts toward your month.`,
    asTheyCome: `Each new ${noun.one} becomes an overview as it arrives, ${ordered}, and counts toward your month.`,
  }[pace];
  return `${line} Checked when you open the app.`;
};
