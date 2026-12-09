import type { FastifyBaseLogger } from "fastify";
import { apiLogLines, type ChatAnswerSources } from "@overview/domain";
import type { AccountId } from "../auth/AccountId.js";
import { reasonOf, statusOf } from "./chatFailure.js";
import type { RecordChatCostOptions } from "./recordChatCost.js";
import {
  streamChatCompletion,
  type ChatCompletionSetup,
  type ChatCompletionStream,
  type PromptMessage,
  type ReplyShape,
} from "./streamChatCompletion.js";
import { streamWebAnswer, type WebAnswerStream } from "./streamWebAnswer.js";
import { WEB_SEARCH_PRICE } from "./webPages.js";

export type WebMode = Exclude<ChatAnswerSources, "source">;

const LINK_RULES = `A web page's id is its full URL exactly as your search returned it; never cite a URL your search didn't return. Never write a link or a URL in the text: the sources carry them.`;

// The material is what the chat is about: "the video", "the reader's overviews", "this project's overviews".
export const webRules = (mode: WebMode, material: string): string =>
  mode === "both"
    ? `For this question the reader chose answers from ${material} and the web. Search the web to check and add to what ${material} says. Cite the ids above for what ${material} says and web pages for what the web says, keeping clear which is which. Where the web contradicts ${material}, say so plainly and cite both. ${LINK_RULES} Set generalKnowledge to true only for a part that rests on neither.`
    : `For this question the reader chose answers from the web only. Search the web and rest every point on web pages. ${material} is only context for what the reader is asking about: never cite its ids, and set inSource to false. ${LINK_RULES} Set generalKnowledge to true only for a part that rests on no web page.`;

export interface OpenedAnswer {
  stream: ChatCompletionStream | WebAnswerStream;
  web: WebAnswerStream | null;
  webUnavailable: boolean;
}

// A search that can't be reached falls back to the source alone: docs/features/chats.md, "Answering from the web".
export const openAnswer = async (
  setup: ChatCompletionSetup,
  answersFrom: ChatAnswerSources,
  prompt: (mode: WebMode | null) => PromptMessage[],
  cacheKey: string,
  shape: ReplyShape | undefined,
  log: FastifyBaseLogger,
): Promise<OpenedAnswer> => {
  if (answersFrom !== "source") {
    try {
      const web = await streamWebAnswer(setup, prompt(answersFrom), cacheKey, shape);
      return { stream: web, web, webUnavailable: false };
    } catch (error) {
      log.warn(apiLogLines.chat.webSearchFailed({ answersFrom, reason: reasonOf(error), status: statusOf(error) }));
    }
  }
  const stream = await streamChatCompletion(setup, prompt(null), cacheKey, shape);
  return { stream, web: null, webUnavailable: answersFrom !== "source" };
};

export const recordWebSearchCost = async (
  { costs, clock }: RecordChatCostOptions,
  accountId: AccountId,
  web: WebAnswerStream | null,
  detail: string,
  log: FastifyBaseLogger,
): Promise<number> => {
  const searches = web?.searches() ?? 0;
  if (searches === 0) {
    return 0;
  }
  const dollars = searches * WEB_SEARCH_PRICE.dollarsPerCall;
  await costs.recordOrLog(clock(), { accountId }, { area: "chat", detail, quantity: searches, dollars }, log);
  return dollars;
};

export const webLogged = (answersFrom: ChatAnswerSources, opened: OpenedAnswer | null) => ({
  answersFrom,
  ...(opened?.web == null
    ? {}
    : { webSearches: opened.web.searches(), webPagesOpened: opened.web.pagesOpened(), webPagesRead: opened.web.pages.size }),
  ...(opened?.webUnavailable === true ? { webUnavailable: true } : {}),
});

// "message", "message-both", "search-web-failed": cost splits by mode (OV-315).
export const costDetail = (
  base: "message" | "search",
  web: WebAnswerStream | null,
  answersFrom: ChatAnswerSources,
  failed = false,
): string => [base, ...(web === null ? [] : [answersFrom]), ...(failed ? ["failed"] : [])].join("-");
