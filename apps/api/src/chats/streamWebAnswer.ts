import type { WebCitation } from "@overview/domain";
import { tokenUsageOf, type TokenUsage } from "@overview/generation";
import { chatModel } from "./chatModel.js";
import {
  CHAT_REPLY,
  ChatProviderError,
  OPENAI_API_URL,
  postWithRetries,
  sseData,
  type ChatCompletionSetup,
  type PromptMessage,
  type ReplyShape,
} from "./streamChatCompletion.js";
import { WebPages } from "./webPages.js";

export interface PagesRead {
  pages: WebCitation[];
}

export interface WebAnswerStream {
  pieces: AsyncGenerator<string | PagesRead>;
  usage: () => TokenUsage | null;
  finishReason: () => string | null;
  pages: WebPages;
  searches: () => number;
  pagesOpened: () => number;
}

interface WebSearchAction {
  type?: unknown;
  url?: unknown;
  sources?: Array<{ url?: unknown; title?: unknown }>;
}

interface ResponsesEvent {
  type?: unknown;
  delta?: unknown;
  item?: { type?: unknown; action?: WebSearchAction };
  annotation?: { type?: unknown; url?: unknown; title?: unknown };
  response?: { status?: unknown; incomplete_details?: { reason?: unknown } | null; usage?: unknown };
}

// Why the Responses API for the web modes: docs/architecture/in-app-chat.md, "Answering from the web (OV-315)".
export const streamWebAnswer = async (
  setup: ChatCompletionSetup,
  messages: readonly PromptMessage[],
  cacheKey: string,
  shape: ReplyShape = CHAT_REPLY,
): Promise<WebAnswerStream> => {
  const body = JSON.stringify({
    model: shape.model ?? chatModel.model,
    max_output_tokens: shape.maxTokens,
    input: messages,
    prompt_cache_key: cacheKey,
    stream: true,
    tools: [{ type: "web_search" }],
    include: ["web_search_call.action.sources"],
    text: { format: { type: "json_schema", name: shape.name, strict: true, schema: shape.schema } },
  });
  return readWebStream(await postWithRetries(setup, `${OPENAI_API_URL}/responses`, body));
};

const textOf = (value: unknown): string | null => (typeof value === "string" ? value : null);

const readWebStream = (body: ReadableStream<Uint8Array>): WebAnswerStream => {
  const pages = new WebPages();
  let usage: TokenUsage | null = null;
  let finishReason: string | null = null;
  let searches = 0;
  let opened = 0;
  const pieces = async function* (): AsyncGenerator<string | PagesRead> {
    for await (const data of sseData(body)) {
      if (data === "[DONE]") {
        return;
      }
      const event = JSON.parse(data) as ResponsesEvent;
      switch (event.type) {
        case "response.output_text.delta": {
          const delta = textOf(event.delta);
          if (delta !== null && delta.length > 0) {
            yield delta;
          }
          break;
        }
        case "response.output_text.annotation.added": {
          const url = textOf(event.annotation?.url);
          const title = textOf(event.annotation?.title);
          if (url !== null && title !== null) {
            pages.name(url, title);
          }
          break;
        }
        case "response.output_item.done": {
          const action = event.item?.type === "web_search_call" ? event.item.action : undefined;
          if (action === undefined) {
            break;
          }
          if (action.type === "search") {
            searches += 1;
          }
          if (action.type === "open_page") {
            opened += 1;
          }
          const found = [
            ...(action.sources ?? []).map((source) => ({ url: textOf(source.url), title: textOf(source.title) })),
            { url: textOf(action.url), title: null },
          ].flatMap(({ url, title }) => {
            const page = url === null ? null : pages.add(url, title);
            return page === null ? [] : [{ ...page }];
          });
          if (found.length > 0) {
            yield { pages: found };
          }
          break;
        }
        case "response.completed": {
          usage = tokenUsageOf("openai", event.response);
          finishReason = "stop";
          return;
        }
        case "response.incomplete": {
          usage = tokenUsageOf("openai", event.response);
          finishReason = event.response?.incomplete_details?.reason === "max_output_tokens" ? "length" : "other";
          return;
        }
        case "response.failed":
        case "error": {
          usage = tokenUsageOf("openai", event.response);
          throw new ChatProviderError(null, "The provider's response failed");
        }
      }
    }
  };
  return {
    pieces: pieces(),
    usage: () => usage,
    finishReason: () => finishReason,
    pages,
    searches: () => searches,
    pagesOpened: () => opened,
  };
};
