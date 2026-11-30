import { Parser } from "htmlparser2";

export interface DigestStory {
  url: string;
  title: string;
  blurb: string;
}

export interface Digest {
  stories: DigestStory[];
  sponsors: number;
}

// Measured on 20 digest issues and 75 ordinary posts (docs/features/followed-feeds.md, "Digests").
export const DIGEST_LIMITS = { fewestStories: 6, leastShare: 0.45, fewestStoryWords: 15, mostStoryWords: 250, fewestTitleWords: 3 };

const SKIPPED = new Set(["script", "style", "nav", "header", "footer", "noscript", "svg"]);
const BLOCKS = new Set([
  "p",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "div",
  "article",
  "section",
  "td",
  "tr",
  "table",
  "blockquote",
  "br",
  "dt",
  "dd",
]);
const PLATFORMS =
  /(^|\.)(twitter|x|facebook|linkedin|instagram|threads|bsky|mastodon|youtube|reddit|substack|beehiiv|mailchi|list-manage|typeform|patreon|buymeacoffee|ko-fi|google|apple|spotify)\.(com|net|app|social|mp|co)$/;
const REDIRECT_PATH = /^\/(link|links|click|redirect|r|out|go)\//i;
const SPONSOR = /\((sponsor|sponsored|partner)\)|\bsponsored by\b|\bpresented by\b|\bin partnership with\b/i;
const READ_TIME = /\s*\((\d+ (minute|min|hour)s? (read|video|watch|listen|form)|github repo|website)\)\s*$/i;
const WORDY = /[\p{L}\p{N}]/u;

const hostOf = (url: URL): string => url.hostname.replace(/^www\./, "");

// The story's own link: another site's, or the newsletter's own redirect to one, never a share button or its own pages.
const storyUrlOf = (href: string, base: URL): string | null => {
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  const host = hostOf(url);
  const own = hostOf(base);
  if (PLATFORMS.test(host) || ((host === own || host.endsWith(`.${own}`)) && !REDIRECT_PATH.test(url.pathname))) {
    return null;
  }
  for (const key of [...url.searchParams.keys()]) {
    if (key.toLowerCase().startsWith("utm_")) {
      url.searchParams.delete(key);
    }
  }
  url.hash = "";
  return url.toString();
};

interface Lead {
  url: string;
  title: string[];
  words: string[];
}

// A story starts at a link that opens its block with a headline, and runs to the next one.
export const digestStories = (html: string, pageUrl: string): Digest | null => {
  const base = new URL(pageUrl);
  const leads: Lead[] = [];
  let total = 0;
  let skipping = 0;
  let blockHasText = false;
  let anchor: { url: string | null; opensBlock: boolean; words: string[] } | null = null;
  let current: Lead | null = null;

  const parser = new Parser(
    {
      onopentag(name, attributes) {
        if (SKIPPED.has(name)) {
          skipping += 1;
          return;
        }
        if (BLOCKS.has(name)) {
          blockHasText = false;
        }
        if (name === "a" && skipping === 0) {
          anchor = { url: attributes.href === undefined ? null : storyUrlOf(attributes.href, base), opensBlock: !blockHasText, words: [] };
        }
      },
      ontext(text) {
        if (skipping > 0) {
          return;
        }
        const words = text.split(/\s+/).filter((word) => word !== "");
        total += words.length;
        if (anchor !== null) {
          anchor.words.push(...words);
          return;
        }
        current?.words.push(...words);
        if (WORDY.test(text)) {
          blockHasText = true;
        }
      },
      onclosetag(name) {
        if (SKIPPED.has(name)) {
          skipping = Math.max(0, skipping - 1);
          return;
        }
        if (name !== "a" || anchor === null) {
          return;
        }
        const { url, opensBlock, words } = anchor;
        anchor = null;
        if (url !== null && opensBlock && words.length >= DIGEST_LIMITS.fewestTitleWords) {
          current = { url, title: words, words: [] };
          leads.push(current);
        } else {
          current?.words.push(...words);
        }
        blockHasText = true;
      },
    },
    { decodeEntities: true },
  );
  parser.write(html);
  parser.end();

  const seen = new Set<string>();
  const stories: DigestStory[] = [];
  let sponsors = 0;
  let storyWords = 0;
  for (const lead of leads) {
    const title = lead.title.join(" ");
    const blurb = lead.words.join(" ");
    const words = lead.title.length + lead.words.length;
    if (SPONSOR.test(`${title} ${blurb.slice(0, 200)}`)) {
      sponsors += 1;
      continue;
    }
    if (words < DIGEST_LIMITS.fewestStoryWords || words > DIGEST_LIMITS.mostStoryWords || seen.has(lead.url)) {
      continue;
    }
    seen.add(lead.url);
    storyWords += words;
    stories.push({ url: lead.url, title: title.replace(READ_TIME, ""), blurb });
  }
  const isDigest = stories.length >= DIGEST_LIMITS.fewestStories && storyWords / Math.max(total, 1) >= DIGEST_LIMITS.leastShare;
  return isDigest ? { stories, sponsors } : null;
};
