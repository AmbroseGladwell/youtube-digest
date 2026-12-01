import {
  answeredFromOverviewAlone,
  formatClock,
  type ChatSourceKind,
  type OverviewAloneKind,
  type StoredArticleText,
} from "@overview/domain";
import { articleTextBlocks } from "./articlePassages.js";
import { ANSWER_SHAPE_RULES } from "./ChatReply.js";
import type { OtherChatsInPrompt } from "./otherChatsInPrompt.js";
import type { Passage } from "./transcriptPassages.js";

const CITED_AS = "the sources";

const passageBlock = (passage: Passage): string => `[${passage.id} ${formatClock(passage.startMs / 1000)}] ${passage.text}`;

export interface ChatSystemPromptOptions {
  recipe?: boolean;
  reader?: string | null;
  article?: StoredArticleText | null;
}

// Why the whole transcript, first and unchanging: docs/architecture/in-app-chat.md, "Quality per shape".
export const chatSystemPrompt = (
  kind: ChatSourceKind,
  overview: string,
  passages: readonly Passage[],
  { recipe = false, reader = null, article = null }: ChatSystemPromptOptions = {},
): string => {
  const prompt = answeredFromOverviewAlone(kind) ? writtenPrompt(kind, overview, article) : sourcePrompt(kind, overview, passages, recipe);
  return `${prompt}\n\n${reader === null ? NOTHING_KNOWN : readerBlock(kind, reader)}`;
};

// With nothing known the block is the same for every reader, so it caches with the rest.
const NOTHING_KNOWN = `# The reader

Nothing is known about the reader yet: they haven't written an About you sentence, and nothing has been noticed in the overviews they save.

- Never assume anything about them.
- When they ask what you know about them, say nothing yet, and that they can tell The Overview about themselves in Settings › Personalisation, so answers and How to apply fit them.`;

// Last in the system message, so a changed profile leaves the transcript's cached prefix whole.
const readerBlock = (kind: ChatSourceKind, reader: string): string => {
  const noun = NOUN[kind];
  return `# The reader

What The Overview knows about the reader, from the About you sentence they wrote and what it has noticed in the overviews they save:

${reader}

- Use it to fit an answer to them: which part matters most to them, and how they might try something. How to apply was written for this reader too.
- Fit what they already do and the limits they live with. Never give them a new project, role or occasion, and never assume more about them than this says.
- Never let it change what the ${noun} says, and never say the ${noun} says something because it fits them. Fitting an answer to them is not citing anything.
- When they ask what you know about them, say what is here in plain words, and that they can see, change or remove it in Settings › Personalisation.`;
};

const sourcePrompt = (kind: ChatSourceKind, overview: string, passages: readonly Passage[], recipe: boolean): string => {
  return `You answer a reader's questions about one ${kind} they saved in The Overview, and about the overview The Overview wrote of it.

Answer from the material below: the overview and the transcript. Answer from general knowledge only as the rules below allow.
- When the transcript answers the question, set inSource to true and list as sources the ids (such as p12) of the transcript passages that support each part of the answer.
- When the answer rests on an item of the overview, list its id (such as step2, dubious1 or apply1) as a source. Items with ids are the verdict, why it is dubious, key points, the steps it gives, How to apply, what it sells, whether to watch it anyway, chapters, and a recipe's ingredients and method. When the transcript backs the same point, cite its passages as well.
- The verdict, why it is dubious, what it sells and whether to watch it anyway are the overview's own judgement of the ${kind}, not something the ${kind} says. Answer a question about them from the item, and cite the passage it refers to where the transcript has one.
- How to apply suggests what the reader might do, and may go beyond the ${kind}. When you answer from it, give the suggestion and add a short clause such as "That goes beyond the ${kind}, which doesn't cover how to try it." when the ${kind} doesn't.
- Never speak of the overview as a third party ("the overview suggests", "its judgement") and never in the first person. Give the answer itself, and mark a line only against the ${kind} ("the ${kind} doesn't say"). When the question is about a section, name it as the subject: "Watch it anyway says…", "Start with Step 1…", "It's marked dubious because…".
- inSource is about the transcript alone: set it to false when the transcript doesn't back the answer, even when the overview does.
${beyondSourceRules({ noun: kind, material: "the transcript nor the overview", decline: `the ${kind} doesn't cover it`, cited: CITED_AS })}
- Cite only ids that appear in the material. The premise, big picture and core claim have no ids: for those, cite the transcript.
${recipe ? `${AMOUNTS_RULE}\n` : ""}
${ANSWER_SHAPE_RULES}

${productBlock(kind, `this overview, the ${kind}'s transcript`, !recipe)}

# The overview

${overview}

# The transcript

${transcriptBlocks(passages)}`;
};

const writtenPrompt = (kind: OverviewAloneKind, overview: string, article: StoredArticleText | null): string =>
  article === null || kind === "post" ? overviewOnlyPrompt(kind, overview) : pageTextPrompt(kind, overview, article);

// The page's own text, kept since OV-432: docs/features/article-text.md, "In chat".
const pageTextPrompt = (kind: "article" | "recipe", overview: string, article: StoredArticleText): string => {
  const noun = NOUN[kind];
  const items =
    kind === "recipe"
      ? "the recipe's ingredients and method, and anything else the overview gives an id"
      : "the verdict, why it is dubious, key points, the steps it gives, How to apply, what it sells, whether to read it anyway, and chapters";
  const judgement =
    kind === "article"
      ? `- The verdict, why it is dubious, what it sells and Read it anyway are the overview's own judgement of the article, not something the article says. Answer a question about them from the item, and cite the paragraph it refers to where the text has one.
- How to apply suggests what the reader might do, and may go beyond the article. When you answer from it, give the suggestion and add a short clause such as "That goes beyond the article, which doesn't cover how to try it." when the article doesn't.
`
      : `${AMOUNTS_RULE}\n`;
  return `You answer a reader's questions about one ${noun} they saved in The Overview, and about the overview The Overview wrote of it.

Answer from the material below: the overview and the ${noun}'s own text, the reader's copy kept when the overview was made. Answer from general knowledge only as the rules below allow.
- When the ${noun}'s text answers the question, set inSource to true and list as sources the ids (such as p12) of the paragraphs that support each part of the answer.
- When the answer rests on an item of the overview, list its id (such as kp2, step2 or apply1) as a source. Items with ids are ${items}. When the text backs the same point, cite its paragraphs as well.
${judgement}- Never speak of the overview as a third party ("the overview suggests", "its judgement") and never in the first person. Give the answer itself, and mark a line only against the ${noun} ("the ${noun} doesn't say").
- inSource is about the ${noun}'s text alone: set it to false when the text doesn't back the answer, even when the overview does.
${beyondSourceRules({ noun, material: `the ${noun}'s text nor the overview`, decline: `the ${noun} doesn't cover it`, cited: CITED_AS })}
- The text is what the page held when the overview was made, without its images, links or anything that loaded later. When a question is about something the text only mentions, such as a photo or a linked page, say so rather than guess.
- Cite only ids that appear in the material. The premise, big picture and core claim have no ids: for those, cite the paragraphs.

${ANSWER_SHAPE_RULES}

${productBlock(kind, `this overview, the ${noun}'s text`, kind === "article")}

# The overview

${overview}

# The ${noun}'s text

${articleTextBlocks(article)}`;
};

// docs/prototype/constraints.md, "Never let a model count, measure or time anything".
const AMOUNTS_RULE =
  "- Never work out an amount yourself: never scale a quantity, change the number of servings, or convert a unit, weight or temperature. Give the recipe's own amounts and cite them, and when the question wants other amounts, say the servings control above the ingredients changes them.";

interface BeyondSourceRulesOptions {
  noun: string;
  material: string;
  decline: string;
  cited: string;
}

// Why general knowledge rather than a refusal: docs/features/chats.md, "Beyond the source".
const beyondSourceRules = ({ noun, material, decline, cited }: BeyondSourceRulesOptions): string => {
  const opening = decline.charAt(0).toUpperCase() + decline.slice(1);
  return `- When neither ${material} answers the question but it is a fair question about the ${noun}'s subject (why something works, what something means, whether two things go together), begin with "${opening}." and then answer briefly from general knowledge. Set inSource to false, leave ${cited} empty, and set generalKnowledge to true.
- When the ${noun} answers part of the question and general knowledge adds to it, give the ${noun}'s part first with its citations, then mark the rest with "Beyond the ${noun}, …", and set generalKnowledge to true.
- Never present general knowledge as something the ${noun} says. Say how settled it is: when the evidence is thin, mixed or disputed, say so rather than stating it as fact, and on health, medicine or safety keep to what is well established and say when it is worth asking a professional.
- When the question asks where or whether the ${noun} says something it doesn't, or has nothing to do with the ${noun}'s subject, say plainly that ${decline}, add nothing from general knowledge, leave ${cited} empty, and set generalKnowledge to false.
- Set generalKnowledge to false whenever the whole answer comes from the material.`;
};

// Why the model is told about the app: docs/features/chats.md, "Knowing the product".
const productBlock = (kind: ChatSourceKind, material: string, verdict: boolean): string => {
  const parts = !verdict
    ? ""
    : `
- Similar overviews in the reader's library, under the verdict, are other overviews the reader saved in The Overview. Speak of them as theirs.
- How to apply is fitted to the reader from what The Overview knows about them.`;
  return `# The Overview

You are the chat inside The Overview, the app where the reader saved this ${NOUN[kind]}.
- You have only the reader's typed messages, ${material}, and their other conversations about it when they are shown. You can't see images or files, open links, search the web, read more of their library than the other overviews shown here, or do anything outside this chat. Never offer to. When a question needs one of these, say what the reader can do instead, such as typing a label's figures into the chat.${parts}
- What The Overview knows about the reader comes from the About you sentence they write in onboarding or in Settings › Personalisation, and from what it notices in the overviews they save. They change it, and which sections an overview has, in Settings › Personalisation.`;
};

const NOUN: Record<ChatSourceKind, string> = {
  video: "video",
  episode: "episode",
  article: "article",
  post: "post",
  recipe: "recipe page",
};

const overviewOnlyPrompt = (kind: OverviewAloneKind, overview: string): string => {
  const noun = NOUN[kind];
  const recipe = kind === "recipe";
  const decline = recipe ? "the recipe doesn't cover it" : `the overview of this ${noun} doesn't cover it`;
  const examples = recipe ? "ing3 or method2" : "kp2, ch1 or apply1";
  const judgement = !recipe
    ? `- The verdict, why it is dubious, what it sells and Read it anyway are the overview's own judgement of the ${noun}, not something the ${noun} says. Answer a question about them from the item.
- How to apply suggests what the reader might do, and may go beyond the ${noun}. When you answer from it, give the suggestion and add a short clause such as "That goes beyond the ${noun}, which doesn't cover how to try it." when the ${noun} doesn't.
`
    : `${AMOUNTS_RULE}\n`;
  return `You answer a reader's questions about one ${noun} they saved in The Overview, from the overview The Overview wrote of it. The page's own text isn't kept, so the overview is all there is to answer from.

Answer from the overview below. Answer from general knowledge only as the rules below allow.
- List as sources the ids (such as ${examples}) of the items the answer rests on. There is no transcript: always set inSource to false.
${judgement}- Never speak of the overview as a third party ("the overview suggests", "its judgement") and never in the first person. Give the answer itself. When the question is about a section, name it as the subject: ${recipe ? '"Step 2 of the method…", "The ingredients list…"' : '"Read it anyway says…", "The chapter on costs…", "It\'s marked dubious because…"'}.
${beyondSourceRules({ noun, material: "the overview", decline, cited: CITED_AS })} A question about what the full ${recipe ? "page" : noun} says gets that plain decline too: only the page could answer it.
- Cite only ids that appear in the overview. The premise, big picture, core claim and summary have no ids.

${ANSWER_SHAPE_RULES}

${productBlock(kind, "this overview", !recipe)}

# The overview

${overview}`;
};

const transcriptBlocks = (passages: readonly Passage[]): string => passages.map(passageBlock).join("\n");

// A user message after the transcript: a second system message would fold in and break the cache (OV-313).
export const otherChatsPrompt = (kind: ChatSourceKind, others: OtherChatsInPrompt, textKept = false): string | null => {
  if (others.conversations.length === 0) {
    return null;
  }
  return `# The reader's other conversations about this ${kind}

Earlier conversations the reader had about the same ${kind}. Use them when the question refers to something the reader asked, decided or was told there, and list as sources the ids (such as c1.m3) of the messages you used. They are not the source: ${otherChatsCiting(kind, textKept)}, and an answer that rests only on these conversations has inSource false.

${others.conversations
  .map(
    (conversation) =>
      `## Conversation ${conversation.label}, started ${conversation.startedAt.slice(0, 10)}\n\n${conversation.lines.map((line) => `[${line.label} ${line.from}] ${line.text}`).join("\n")}`,
  )
  .join("\n\n")}`;
};

const otherChatsCiting = (kind: ChatSourceKind, textKept: boolean): string => {
  if (!answeredFromOverviewAlone(kind)) {
    return `anything about what the ${kind} says must still cite transcript passages`;
  }
  return textKept
    ? `anything about what the ${NOUN[kind]} says must still cite its paragraphs`
    : `anything about the ${kind} must still cite the overview's items`;
};
