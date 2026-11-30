import { overviewMarkdown, type ChatSource, type OtherOverviewCitation, type Overview, type Project, type Topic } from "@overview/domain";
import { labelledPassageLine, otherSourcePlace, type SourcePassage } from "./SourcePassage.js";

export interface SourcesTurn {
  sources: readonly ChatSource[];
  setAside: readonly string[];
  minutes?: ReadonlyArray<{ overviewId: string; passages: readonly SourcePassage[] }>;
}

export interface LabelledSource {
  source: ChatSource;
  overview: Overview;
}

export interface OtherSourcesInPrompt {
  blocks: Array<string | null>;
  labels: ReadonlyMap<string, LabelledSource>;
  minuteLabels: ReadonlyMap<string, OtherOverviewCitation>;
}

// Why every turn is rebuilt the same way: docs/features/chats.md, "Other overviews".
export const otherSourcesInPrompt = (
  turns: readonly SourcesTurn[],
  overviews: ReadonlyMap<string, Overview>,
  projects: ReadonlyMap<string, Project>,
  topics: ReadonlyMap<string, Topic> = new Map(),
): OtherSourcesInPrompt => {
  const labels = new Map<string, LabelledSource>();
  const minuteLabels = new Map<string, OtherOverviewCitation>();
  const titles = new Map<string, string>();
  let shown = false;
  const blocks = turns.map(({ sources, setAside, minutes = [] }) => {
    const present = sources.flatMap((source) => {
      titles.set(source.label, source.title);
      const overview = overviews.get(source.overviewId);
      return overview === undefined ? [] : [{ source, overview }];
    });
    for (const entry of present) {
      labels.set(entry.source.label, entry);
    }
    for (const label of setAside) {
      labels.delete(label);
      for (const key of [...minuteLabels.keys()]) {
        if (key.startsWith(`${label}.`)) {
          minuteLabels.delete(key);
        }
      }
    }
    const labelOf = (overviewId: string) => [...labels].reverse().find(([, entry]) => entry.source.overviewId === overviewId)?.[0];
    const shownMinutes = minutes.flatMap(({ overviewId, passages }) => {
      const label = labelOf(overviewId);
      if (label === undefined || passages.length === 0) {
        return [];
      }
      const { source } = labels.get(label)!;
      for (const passage of passages) {
        minuteLabels.set(`${label}.${passage.id}`, {
          overviewId: source.overviewId,
          title: source.title,
          item: null,
          ...otherSourcePlace(passage),
        });
      }
      return [{ label, title: source.title, passages }];
    });
    const parts = [
      present.length === 0 ? null : sourcesBlock(present, projects, topics, !shown),
      shownMinutes.length === 0 ? null : minutesBlock(shownMinutes),
      setAside.length === 0 ? null : setAsideBlock(setAside.map((label) => `${label} (${titles.get(label) ?? "an overview"})`)),
    ].filter((part) => part !== null);
    if (present.length > 0) {
      shown = true;
    }
    return parts.length === 0 ? null : parts.join("\n\n");
  });
  return { blocks, labels, minuteLabels };
};

interface ShownMinutes {
  label: string;
  title: string;
  passages: readonly SourcePassage[];
}

const minutesBlock = (shown: ReadonlyArray<ShownMinutes>): string => {
  return `# Minutes of their transcripts that match the question's words

Each line is a minute of the transcript of one of the reader's other overviews above, with its id (such as S2.p14), or, for a web page, a paragraph of the page's text. When an answer uses one, list its id as a source, even where this chat's own material has no transcript. inSource is still about this chat's own transcript alone.

${shown.map(({ label, title, passages }) => `## ${label}: ${title}\n\n${passages.map((passage) => labelledPassageLine(label, passage)).join("\n")}`).join("\n\n")}`;
};

const listed = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const FIRST_LEAD = `# Other overviews from the reader's library

The reader saved these too. They are not what this chat is about, but the reader may ask about them or how they apply here. Each is labelled S1, S2 and so on, and its ids carry the label (such as S2.kp3).
- When an answer uses one, name it by its title in the answer, and list its ids as sources. Their transcripts aren't shown, except any minutes of them listed below, which are cited the same way.
- When two of them disagree, or one disagrees with this source, say so plainly rather than blending them.
- When none of them answers a question about the reader's other saved overviews, say none of the overviews you were shown cover it, and cite none of them. Never say the reader's library has nothing on it: you are only shown a few.
- inSource is still about this chat's own transcript alone.`;

const LATER_LEAD = `# More overviews from the reader's library

Added for this question, labelled and cited as before.`;

const sourcesBlock = (
  present: readonly LabelledSource[],
  projects: ReadonlyMap<string, Project>,
  topics: ReadonlyMap<string, Topic>,
  first: boolean,
): string => {
  const pinned = present
    .filter(({ source }) => source.how === "pinned" && source.projectId === undefined && source.topicId === undefined)
    .map(({ source }) => source.label);
  const projectIds = [...new Set(present.flatMap(({ source }) => (source.projectId === undefined ? [] : [source.projectId])))];
  const topicIds = [...new Set(present.flatMap(({ source }) => (source.topicId === undefined ? [] : [source.topicId])))];
  const anyBrief = present.some(({ source }) => source.brief === true);
  const lines = [
    pinned.length === 0 ? null : `The reader pinned ${listed(pinned)} to this conversation with "@".`,
    ...projectIds.map((projectId) => projectLead(projects.get(projectId), present, projectId)),
    ...topicIds.map((topicId) => topicLead(topics.get(topicId), present, topicId)),
    anyBrief ? "Cite an overview listed in brief by its label alone (such as S7)." : null,
  ].filter((line) => line !== null);
  const whole = present
    .filter(({ source }) => source.brief !== true)
    .map(
      ({ source, overview }) => `## ${source.label}\n\n${overviewMarkdown(overview, { partIds: true, partIdPrefix: `${source.label}.` })}`,
    );
  const briefs = projectIds.flatMap((projectId) => {
    const brief = present.filter(({ source }) => source.projectId === projectId && source.brief === true);
    if (brief.length === 0) {
      return [];
    }
    return [`# The rest of ${projectName(projects.get(projectId))}, in brief\n\n${brief.map(briefLine).join("\n\n")}`];
  });
  const topicBriefs = topicIds.flatMap((topicId) => {
    const brief = present.filter(({ source }) => source.topicId === topicId && source.brief === true);
    if (brief.length === 0) {
      return [];
    }
    return [`# The rest of ${topicName(topics.get(topicId))}, in brief\n\n${brief.map(briefLine).join("\n\n")}`];
  });
  return [first ? FIRST_LEAD : LATER_LEAD, lines.join("\n"), ...whole, ...briefs, ...topicBriefs]
    .filter((part) => part !== "")
    .join("\n\n");
};

const projectName = (project: Project | undefined): string => (project === undefined ? "the project" : `"${project.name}"`);

const membersLine = (members: readonly LabelledSource[]): string => {
  const whole = members.filter(({ source }) => source.brief !== true).map(({ source }) => source.label);
  const brief = members.length > whole.length;
  return `Its overviews are ${listed(members.map(({ source }) => source.label))}.${
    brief
      ? ` The ${whole.length === 1 ? "one" : "few"} closest to the question (${listed(whole)}) ${whole.length === 1 ? "is" : "are"} given in full; the rest are listed in brief, by title, big picture and core claim.`
      : ""
  }`;
};

const projectLead = (project: Project | undefined, present: readonly LabelledSource[], projectId: string): string => {
  const purpose = project?.purpose === null || project?.purpose === undefined ? "" : `, which they keep for this: "${project.purpose}"`;
  const name = project === undefined ? "one of their projects" : `their project "${project.name}"`;
  return `The reader pinned ${name} to this conversation${purpose}. ${membersLine(present.filter(({ source }) => source.projectId === projectId))}`;
};

const topicName = (topic: Topic | undefined): string => (topic === undefined ? "the topic" : `the topic "${topic.name}"`);

const topicLead = (topic: Topic | undefined, present: readonly LabelledSource[], topicId: string): string => {
  const name = topic === undefined ? "one of their topics" : `their topic "${topic.name}"`;
  return `The reader pinned ${name} to this conversation. ${membersLine(present.filter(({ source }) => source.topicId === topicId))}`;
};

const briefLine = ({ source, overview }: LabelledSource): string =>
  [`## [${source.label}] ${overview.source.title}`, overview.bigPicture ?? "", overview.coreClaim].filter((line) => line !== "").join("\n");

const setAsideBlock = (named: readonly string[]): string =>
  `The reader set aside ${listed(named)} from this conversation. Don't use or cite ${named.length === 1 ? "it" : "them"} from here on.`;
