import type { ChatScopeStats } from "@overview/domain";

const overviews = (count: number) => `${count} ${count === 1 ? "overview" : "overviews"}`;

const scopeLine = (stats: ChatScopeStats, scope: "library" | "project"): string => {
  const whole = scope === "library" ? `your ${overviews(stats.overviews)}` : `this project's ${overviews(stats.overviews)}`;
  if (stats.looked !== undefined) {
    const across = stats.looked === stats.overviews ? whole : `${stats.looked} of ${whole}`;
    return stats.read === undefined || stats.read === 0
      ? `Looked across ${across}`
      : `Looked across ${across} · read ${stats.read} in full`;
  }
  return stats.read === undefined ? `Over ${whole}` : `From ${stats.read} of ${whole}`;
};

const webPages = (count: number) => (count === 0 ? "" : ` and ${count} web ${count === 1 ? "page" : "pages"}`);

// Design 315i: "From 3 of your 208 overviews and 3 web pages", the pages the answer cited.
export const askStatsLine = (stats: ChatScopeStats, scope: "library" | "project", webCited = 0): string =>
  `${scopeLine(stats, scope)}${webPages(webCited)}`;
