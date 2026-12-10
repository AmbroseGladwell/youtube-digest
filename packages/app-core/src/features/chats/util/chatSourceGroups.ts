import { isWebCitation, relationLabel, type ChatAnswerSections, type ChatCitation } from "@overview/domain";

export const citationKey = (citation: ChatCitation): string => {
  if ("chatId" in citation) {
    return `c:${citation.chatId}`;
  }
  if (isWebCitation(citation)) {
    return `w:${citation.url}`;
  }
  if ("overviewId" in citation) {
    return `o:${citation.overviewId}:${citation.item?.part ?? ""}:${citation.item?.index ?? ""}:${citation.range?.startMs ?? ""}:${citation.paragraph ?? ""}`;
  }
  return "startMs" in citation ? `t:${citation.startMs}` : `p:${JSON.stringify(citation)}`;
};

export const byRelation = (sources: ChatAnswerSections["introSources"]) => {
  const groups = new Map<string, ChatCitation[]>();
  for (const { citation, relation } of sources) {
    const label = relationLabel(relation);
    const held = groups.get(label) ?? [];
    if (!held.some((each) => citationKey(each) === citationKey(citation))) {
      held.push(citation);
    }
    groups.set(label, held);
  }
  return [...groups.entries()];
};

export type SourceOrigin = "source" | "overviews" | "web";

export const SOURCE_ORIGINS: readonly SourceOrigin[] = ["source", "overviews", "web"];

// Where a point came from, kept apart (design 315g): its own source, other overviews, or the web.
export const originOf = (citation: ChatCitation): SourceOrigin => {
  if (isWebCitation(citation)) {
    return "web";
  }
  return "overviewId" in citation ? "overviews" : "source";
};

export const byOrigin = (cited: readonly ChatCitation[]): [SourceOrigin, ChatCitation[]][] =>
  SOURCE_ORIGINS.map((origin): [SourceOrigin, ChatCitation[]] => [
    origin,
    cited.filter((citation) => originOf(citation) === origin),
  ]).filter(([, held]) => held.length > 0);
