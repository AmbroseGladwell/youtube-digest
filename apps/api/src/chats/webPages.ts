import { MAX_KEPT_WEB_PAGES, type WebCitation } from "@overview/domain";
import { OPENAI_PRICING_URL } from "@overview/generation";

export const WEB_SEARCH_PRICE = {
  dollarsPerCall: 0.01,
  checkedOn: "2026-12-08",
  source: OPENAI_PRICING_URL,
};

const WEB_ID = /^https?:\/\//i;

export const isWebId = (id: string): boolean => WEB_ID.test(id);

export const webPageKey = (url: string): string => url.replace(/[?#].*$/, "").replace(/\/+$/, "");

export const withoutTracking = (url: string): string | null => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.startsWith("utm_")) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
};

export const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, "");

export interface KeptWebPages {
  webPagesRead?: number;
  webPages?: WebCitation[];
}

// The pages a web search returned, by address without its query; the title is the search's, or the host.
export class WebPages {
  #pages = new Map<string, WebCitation>();

  add(url: string, title: string | null = null): WebCitation | null {
    const clean = withoutTracking(url);
    if (clean === null) {
      return null;
    }
    const key = webPageKey(clean);
    const known = this.#pages.get(key);
    const named = title?.trim() ?? "";
    if (known !== undefined) {
      if (named !== "" && known.title === hostOf(known.url)) {
        known.title = named;
      }
      return null;
    }
    const page = { url: clean, title: named === "" ? hostOf(clean) : named };
    this.#pages.set(key, page);
    return page;
  }

  name(url: string, title: string): void {
    const clean = withoutTracking(url);
    const known = clean === null ? undefined : this.#pages.get(webPageKey(clean));
    if (known !== undefined && title.trim() !== "" && known.title === hostOf(known.url)) {
      known.title = title.trim();
    }
  }

  get size(): number {
    return this.#pages.size;
  }

  // What the reader's message keeps of them: how many, and the first few in the order they came.
  kept(): KeptWebPages {
    if (this.#pages.size === 0) {
      return {};
    }
    return {
      webPagesRead: this.#pages.size,
      webPages: [...this.#pages.values()].slice(0, MAX_KEPT_WEB_PAGES).map((page) => ({ ...page })),
    };
  }

  citationsOf(ids: readonly string[]): WebCitation[] {
    const cited = new Map<string, WebCitation>();
    for (const id of ids) {
      const clean = isWebId(id) ? withoutTracking(id) : null;
      const page = clean === null ? undefined : this.#pages.get(webPageKey(clean));
      if (page !== undefined) {
        cited.set(page.url, { ...page });
      }
    }
    return [...cited.values()];
  }
}
