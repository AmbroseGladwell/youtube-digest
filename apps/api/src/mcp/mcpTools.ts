import { z } from "zod";
import {
  NOVELTY_LABEL,
  apiLogLines,
  formatTimestamp,
  OverviewId,
  StoredArticleText,
  StoredTranscript,
  overviewMarkdown,
  sameTopicName,
  tagUsage,
  transcriptBlocks,
  transcriptPlainText,
  type Topic,
  sourceKey,
  sourceName,
  sourceUrl,
  type Source,
  type WebSource,
  isWrittenPost,
} from "@overview/domain";
import type { Library, LibraryEntry } from "./Library.js";
import { LibraryFilters } from "./LibraryFilters.js";
import { changeProjectMembers } from "./changeProjectMembers.js";
import { createProject } from "./createProject.js";
import { getChat } from "./getChat.js";
import { getProfile } from "./getProfile.js";
import { getProject } from "./getProject.js";
import { listChats } from "./listChats.js";
import { listProjects } from "./listProjects.js";
import { markOverviews } from "./markOverviews.js";
import { mcpTool, toolError, type McpTool, type McpToolContext, type McpToolOutcome } from "./McpTool.js";
import { pageOf, type Page } from "./pageOf.js";
import { projectOverviews } from "./projectOverviews.js";
import { readChats } from "./readChats.js";
import { readLibrary } from "./readLibrary.js";
import { isProject, resolveProject } from "./resolveProject.js";
import { searchWithMeaning, type LibrarySearch, type ResolvedFilters } from "./searchLibrary.js";
import { searchTranscripts } from "./searchTranscripts.js";
import { articleTextPart } from "./articleTextPart.js";
import { blockIndexAt, millisecondsOf, TIMESTAMP, transcriptPage } from "./transcriptPage.js";

// Why these sizes: docs/features/mcp-connector.md, "The context budget".
const MACHINE_WORDS: Record<Exclude<Source["kind"], "web">, string> = {
  youtube: "Machine-transcribed: the video had no captions of its own",
  podcast: "Machine-transcribed",
  tiktok: "TikTok's machine captions",
  instagram: "Machine-transcribed",
  facebook: "Machine-transcribed or Facebook's machine captions",
};

export const LISTING_PAGE_SIZE = 50;
export const OVERVIEWS_PER_CALL = 10;

const OverviewIdInput = z.string().describe("The overview's id");
const Cursor = z.string().regex(/^\d+$/).optional().describe("Where to carry on from: the cursor the previous call ended with");

const topicNames = (topics: Topic[], entry: LibraryEntry) =>
  entry.overview.topicIds.flatMap((id) => topics.find((topic) => topic.id === id)?.name ?? []);

const resolveFilters = (library: Library, { topic, project, ...filters }: LibraryFilters): ResolvedFilters | McpToolOutcome => {
  let resolved: ResolvedFilters = filters;
  if (topic !== undefined) {
    const found = library.topics.find((candidate) => candidate.id === topic || sameTopicName(candidate.name, topic));
    if (found === undefined) {
      return toolError(`There is no topic called "${topic}" in this library. list_topics names every topic.`);
    }
    resolved = { ...resolved, topicId: found.id };
  }
  if (project !== undefined) {
    const found = resolveProject(library, project);
    if (!isProject(found)) {
      return found;
    }
    resolved = { ...resolved, inProject: new Set(projectOverviews(library, found.id).map(({ overview }) => overview.id)) };
  }
  return resolved;
};

const isOutcome = (value: ResolvedFilters | McpToolOutcome): value is McpToolOutcome => "text" in value;

const listingLine = (library: Library, entry: LibraryEntry, byMeaning: boolean): string => {
  const { overview } = entry;
  const facts = [
    byMeaning ? "matched by meaning" : null,
    sourceName(overview.source),
    overview.verdict === null ? null : `${NOVELTY_LABEL[overview.verdict.novelty]}${overview.verdict.dubious ? ", dubious" : ""}`,
    `topics: ${topicNames(library.topics, entry).join(", ") || "none"}`,
    `saved ${overview.savedAt.slice(0, 10)}`,
    `id ${overview.id}`,
  ].filter((fact) => fact !== null);
  return `- **${overview.source.title}** (${facts.join(" · ")})\n  ${overview.inOneLine}`;
};

const overviewText = (library: Library, entry: LibraryEntry, byMeaning: boolean): string => {
  const topics = topicNames(library.topics, entry);
  const matched = byMeaning ? "\nMatched by meaning, not by word" : "";
  return `Overview id: ${entry.overview.id}\nTopics: ${topics.join(", ") || "none"}${matched}\n\n${overviewMarkdown(entry.overview)}`;
};

interface McpSearch extends LibrarySearch {
  notes: string[];
}

// Degrade visibly: the assistant is told when it is reading word matches only.
const searchEntries = async (
  entries: LibraryEntry[],
  filters: ResolvedFilters,
  { meaning, accountId, log }: McpToolContext,
): Promise<McpSearch> => {
  const query = filters.query?.trim() ?? "";
  if (query === "") {
    return { ...searchWithMeaning(entries, filters, []), notes: [] };
  }
  const result = meaning === null ? { available: false as const } : await meaning.search(accountId, query);
  const found = searchWithMeaning(entries, filters, result.available ? result.matches.map((match) => match.overviewId) : []);
  log.info(
    apiLogLines.meaning.searched({
      source: "mcp",
      wordMatches: found.entries.length - found.byMeaning.size,
      meaningOnly: found.byMeaning.size,
      available: result.available,
    }),
  );
  return {
    ...found,
    notes: result.available ? [] : ["Matching by meaning is unavailable right now, so these match by word only."],
  };
};

const pageFooter = (page: Page<unknown>, noun: string): string[] => {
  const lines = [];
  if (page.items.length > 0 && page.total > page.items.length) {
    lines.push(`These are ${noun} ${page.first + 1}–${page.first + page.items.length} of ${page.total}.`);
  }
  if (page.next !== null) {
    lines.push(`More remain: call again with cursor "${page.next}" for the next ${noun}.`);
  }
  return lines;
};

const unreadableNote = (library: Library): string[] =>
  library.unreadable === 0 ? [] : [`${library.unreadable} saved overview(s) could not be read by this server and are left out.`];

const searchOverviews = mcpTool({
  name: "search_overviews",
  title: "Search overviews",
  description:
    "Search the reader's saved video overviews, newest saved first. A query finds the overviews that contain every word first, then up to 5 more that are close in meaning without sharing the words, marked as matched by meaning. Returns a light listing (title, channel, verdict, topics, saved date, id and the one-line premise) to choose from; read the full notes with get_overview or get_overviews. With no filters it lists the whole library.",
  input: LibraryFilters.extend({ cursor: Cursor }),
  run: async ({ cursor, ...filters }, context) => {
    const library = await readLibrary(context.sql, context.accountId);
    const resolved = resolveFilters(library, filters);
    if (isOutcome(resolved)) {
      return resolved;
    }
    const found = await searchEntries(library.entries, resolved, context);
    const page = pageOf(found.entries, cursor, LISTING_PAGE_SIZE);
    const lines =
      page.total === 0
        ? ["No saved overviews match."]
        : [
            `${page.total} saved overview(s) match.`,
            "",
            ...page.items.map((entry) => listingLine(library, entry, found.byMeaning.has(entry.overview.id))),
          ];
    return {
      text: [...lines, "", ...pageFooter(page, "results"), ...found.notes, ...unreadableNote(library)].join("\n").trim(),
      overviews: page.items.length,
    };
  },
});

const listTopics = mcpTool({
  name: "list_topics",
  title: "List topics",
  description:
    "List the topics the reader files their overviews under, with how many overviews each holds. A topic's name or id can be passed to search_overviews and get_overviews.",
  input: z.object({}),
  run: async (_input, { sql, accountId }) => {
    const library = await readLibrary(sql, accountId);
    const counted = library.topics
      .map((topic) => ({
        topic,
        count: library.entries.filter((entry) => entry.overview.topicIds.includes(topic.id)).length,
      }))
      .sort((left, right) => right.count - left.count || left.topic.name.localeCompare(right.topic.name));
    const unfiled = library.entries.filter((entry) => entry.overview.topicIds.length === 0).length;
    const lines = counted.map(
      ({ topic, count }) =>
        `- **${topic.name}**: ${count} overview(s) · id ${topic.id}${topic.description === null ? "" : `\n  ${topic.description}`}`,
    );
    return {
      text: [
        counted.length === 0 ? "The reader has no topics yet." : `${counted.length} topic(s):`,
        ...lines,
        ...(unfiled === 0 ? [] : [`${unfiled} overview(s) are not filed under any topic.`]),
      ].join("\n"),
    };
  },
});

const listTags = mcpTool({
  name: "list_tags",
  title: "List tags",
  description:
    "List the tags on the reader's overviews, most used first, with how many overviews carry each. Tags name a subject, so overviews that share one are about the same thing. A tag can be passed to search_overviews and get_overviews.",
  input: z.object({}),
  run: async (_input, { sql, accountId }) => {
    const library = await readLibrary(sql, accountId);
    const counted = tagUsage(library.entries.map(({ overview, state }) => [...overview.tags, ...(state?.userTags ?? [])]));
    return {
      text: [
        counted.length === 0 ? "The reader's overviews have no tags yet." : `${counted.length} tag(s):`,
        ...counted.map(({ tag, count }) => `- ${tag}: ${count} overview(s)`),
      ].join("\n"),
    };
  },
});

const getOverview = mcpTool({
  name: "get_overview",
  title: "Read one overview",
  description:
    "Read one saved overview in full, as Markdown: premise, big picture (the question it engages and what else it covers, on longer sources), core claim, verdict (with why it is dubious, when it is), key points, how to apply, what it sells, whether to watch it anyway, chapters, and questions to ask next, written for this reader, which you can offer them. Every chapter links to its moment in the video, for citing. Ends by naming the reader's conversations about it in the app, if any, for get_chat.",
  input: z.object({ id: OverviewIdInput }),
  run: async ({ id }, { sql, accountId }) => {
    const library = await readLibrary(sql, accountId);
    const entry = library.entries.find((candidate) => candidate.overview.id === id);
    if (entry === undefined) {
      return toolError(`There is no overview with id ${id} in this library.`);
    }
    const chats = (await readChats(sql, accountId, [id])).sort((left, right) => left.startedAt.localeCompare(right.startedAt));
    const conversations =
      chats.length === 0
        ? ""
        : `\n\nThe reader has ${chats.length} conversation(s) about this overview in the app; read one with get_chat: ${chats.map((chat) => chat.id).join(", ")}.`;
    return { text: `${overviewText(library, entry, false)}${conversations}`, overviews: 1 };
  },
});

const getOverviews = mcpTool({
  name: "get_overviews",
  title: "Read many overviews",
  description: `Read many saved overviews in full in one call, to compare or combine what several videos say. Choose them by ids, or by the same filters as search_overviews (a topic, a search, a tag, a date range), or both. Returns at most ${OVERVIEWS_PER_CALL} per call, newest saved first, with a cursor for the rest. Never includes transcripts: use get_transcript for the source behind one claim.`,
  input: LibraryFilters.extend({
    ids: z.array(z.string()).max(OVERVIEWS_PER_CALL).optional().describe("The overviews' ids"),
    cursor: Cursor,
  }),
  run: async ({ ids, cursor, ...filters }, context) => {
    const library = await readLibrary(context.sql, context.accountId);
    const resolved = resolveFilters(library, filters);
    if (isOutcome(resolved)) {
      return resolved;
    }
    const chosen = ids === undefined ? library.entries : library.entries.filter((entry) => ids.includes(entry.overview.id));
    const found = await searchEntries(chosen, resolved, context);
    const page = pageOf(found.entries, cursor, OVERVIEWS_PER_CALL);
    const missing = (ids ?? []).filter((id) => !library.entries.some((entry) => entry.overview.id === id));
    const notes = [
      ...(missing.length === 0 ? [] : [`Not in this library: ${missing.join(", ")}.`]),
      ...pageFooter(page, "overviews"),
      ...found.notes,
      ...unreadableNote(library),
    ];
    const body =
      page.total === 0
        ? "No saved overviews match."
        : page.items.map((entry) => overviewText(library, entry, found.byMeaning.has(entry.overview.id))).join("\n---\n\n");
    return {
      text: [`${page.total} saved overview(s) match.`, ...notes, "", body].join("\n").trim(),
      overviews: page.items.length,
    };
  },
});

const NONE_KEPT_BEFORE = "overviews made before 30 November 2026 kept none";

const articleTextOutcome = (source: WebSource, recipe: boolean, stored: unknown, first: number): McpToolOutcome => {
  const article = StoredArticleText.safeParse(stored);
  if (!article.success) {
    return toolError(
      recipe
        ? `No text is kept for this recipe page: ${NONE_KEPT_BEFORE}. The overview carries the page's ingredients and method, and the page is at its link.`
        : `No text is kept for this article: ${NONE_KEPT_BEFORE}. Read the article at its link.`,
    );
  }
  const lastNumber = article.data.sections.at(-1)!.paragraphs.at(-1)!.number;
  if (first > lastNumber) {
    return toolError(`There is no paragraph ${first}: this page's paragraphs run 0–${lastNumber}.`);
  }
  const part = articleTextPart(article.data, source.url, first);
  const where =
    first === 0 && part.next === null
      ? []
      : [
          `This part runs paragraphs ${first}–${part.last} of 0–${lastNumber}.`,
          ...(part.next === null ? [] : [`More follows: call again with cursor "${part.next}" for the next part.`]),
        ];
  return {
    text: [
      [source.title, sourceName(source), source.url].join("\n"),
      "The reader's own copy of the page's text, each paragraph numbered: cite it as paragraph n.",
      part.text,
      where.join("\n"),
    ]
      .join("\n\n")
      .trim(),
  };
};

const getTranscript = mcpTool({
  name: "get_transcript",
  title: "Read a transcript",
  description:
    "Read the transcript behind one saved overview, the reader's own copy, each paragraph stamped with the time it was said. For an article or recipe page it is the page's text instead, under its headings, each paragraph numbered: cite those as paragraph numbers, not times. Use it for anything the overview doesn't cover or to check what was actually said, rather than finding a transcript or the page on the web. To find where something was said, search_transcripts first, then read from its moment with `from`, or from its paragraph with `paragraph`. A long transcript comes in parts: carry on with the cursor each part ends with. Read one transcript at a time, not to survey many.",
  input: z.object({
    id: OverviewIdInput,
    from: z.string().regex(TIMESTAMP).optional().describe("Start at this time, such as 1:02:03 or 14:30"),
    paragraph: z.number().int().nonnegative().optional().describe("For an article, start at this paragraph number"),
    cursor: Cursor,
  }),
  run: async ({ id, from, paragraph, cursor }, { sql, accountId, transcripts }) => {
    if ([from, paragraph, cursor].filter((start) => start !== undefined).length > 1) {
      return toolError("Pass one of from, paragraph or cursor, not more.");
    }
    const parsedId = OverviewId.safeParse(id);
    const library = await readLibrary(sql, accountId);
    const entry = parsedId.success ? library.entries.find((candidate) => candidate.overview.id === parsedId.data) : undefined;
    if (entry === undefined) {
      return toolError(`There is no overview with id ${id} in this library.`);
    }
    const { source } = entry.overview;
    if (isWrittenPost(source)) {
      return toolError("Photo and text posts have no transcript: the overview was written from the post's description.");
    }
    const key = sourceKey(source);
    const stored = key === null ? null : await transcripts.get(accountId, key);
    if (source.kind === "web") {
      if (from !== undefined) {
        return toolError("An article has no times: pass paragraph to start at a paragraph number.");
      }
      return articleTextOutcome(source, entry.overview.recipe !== null, stored, paragraph ?? Number(cursor ?? 0));
    }
    if (paragraph !== undefined) {
      return toolError("Only an article's text has paragraph numbers: pass from to start at a time.");
    }
    const transcript = StoredTranscript.safeParse(stored);
    if (!transcript.success) {
      return toolError(`No transcript is kept for this ${source.kind === "podcast" ? "episode" : "video"}.`);
    }
    const head = source.kind === "youtube" ? source : { title: source.title, channel: sourceName(source), url: sourceUrl(source) };
    const blocks = transcriptBlocks(transcript.data.segments);
    const first = from === undefined ? Number(cursor ?? 0) : blockIndexAt(blocks, millisecondsOf(from)!);
    const end = blocks.at(-1)?.endMs ?? 0;
    if (first >= blocks.length && blocks.length > 0) {
      return toolError(`Nothing is said after ${formatTimestamp(end)}, where this transcript ends.`);
    }
    const page = transcriptPage(blocks, first);
    const shown = page.blocks;
    const whole = first === 0 && page.next === null;
    const where = whole
      ? []
      : [
          `This part runs ${formatTimestamp(shown[0]!.startMs)}–${formatTimestamp(shown.at(-1)!.endMs)} of ${formatTimestamp(end)}.`,
          ...(page.next === null ? [] : [`More follows: call again with cursor "${page.next}" for the next part.`]),
        ];
    const text = [transcriptPlainText(head, shown), ...where].join("\n");
    return {
      text: transcript.data.generated ? `${MACHINE_WORDS[source.kind]}, so some words may be misheard.\n\n${text}` : text,
    };
  },
});

export const mcpTools: readonly McpTool[] = [
  searchOverviews,
  listTopics,
  listTags,
  getOverview,
  getOverviews,
  getTranscript,
  searchTranscripts,
  listChats,
  getChat,
  listProjects,
  getProject,
  getProfile,
  markOverviews,
  createProject,
  changeProjectMembers,
];
