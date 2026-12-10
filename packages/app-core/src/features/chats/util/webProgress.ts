import type { ChatAnswerSources, WebCitation } from "@overview/domain";

// The pages the search returned so far; none yet is "Searching the web" (design 315e).
export interface WebProgress {
  pages: WebCitation[];
}

export const webProgressOf = (answersFrom: ChatAnswerSources): WebProgress | null => (answersFrom === "source" ? null : { pages: [] });

export const withPagesRead = (web: WebProgress | null, pages: readonly WebCitation[]): WebProgress => {
  const held = web?.pages ?? [];
  const fresh = pages.filter(
    (page, index) => !held.some((each) => each.url === page.url) && pages.findIndex((each) => each.url === page.url) === index,
  );
  return { pages: [...held, ...fresh] };
};

export const domainOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// A title that only repeats the host says nothing more, so the chip shows the domain alone (design 315l).
export const pageTitleOf = (page: WebCitation): string | null => {
  const domain = domainOf(page.url);
  const title = page.title.trim();
  return title === "" || title.replace(/^www\./, "") === domain ? null : title;
};
