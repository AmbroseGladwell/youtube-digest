import type { PromptMessage } from "./streamChatCompletion.js";

export interface FakeWebSearch {
  pages: string[];
  searches?: number;
  titles?: Record<string, string>;
}

export type FakeChatAnswer =
  | { reply: unknown; usage?: unknown; finishReason?: string; web?: FakeWebSearch }
  | { status: number; retryAfter?: string };

export interface FakeChatOpenAi {
  http: typeof fetch;
  answers: FakeChatAnswer[];
  requests: Array<{
    url: string;
    model: unknown;
    messages: PromptMessage[];
    cacheKey: unknown;
    stream: unknown;
    maxTokens: unknown;
    tools?: unknown;
  }>;
}

export const CHAT_USAGE = { prompt_tokens: 10_000, completion_tokens: 80, prompt_tokens_details: { cached_tokens: 8_000 } };
export const WEB_USAGE = { input_tokens: 20_000, output_tokens: 500, input_tokens_details: { cached_tokens: 8_000 } };

const sse = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

const responsesChunks = (content: string, answer: { usage?: unknown; finishReason?: string; web?: FakeWebSearch }): string[] => {
  const web = answer.web ?? { pages: [] };
  const searches = web.searches ?? 1;
  const chunks = Array.from({ length: searches }, (_, index) =>
    sse({
      type: "response.output_item.done",
      item: {
        type: "web_search_call",
        action: { type: "search", sources: index === 0 ? web.pages.map((url) => ({ type: "url", url })) : [] },
      },
    }),
  );
  for (let start = 0; start < content.length; start += 7) {
    chunks.push(sse({ type: "response.output_text.delta", delta: content.slice(start, start + 7) }));
  }
  for (const [url, title] of Object.entries(web.titles ?? {})) {
    chunks.push(sse({ type: "response.output_text.annotation.added", annotation: { type: "url_citation", url, title } }));
  }
  const cut = answer.finishReason === "length";
  chunks.push(
    sse({
      type: cut ? "response.incomplete" : "response.completed",
      response: { usage: answer.usage ?? WEB_USAGE, ...(cut ? { incomplete_details: { reason: "max_output_tokens" } } : {}) },
    }),
  );
  return chunks;
};

// Each call takes the next answer, the last repeating; a non-string reply streams as JSON in small chunks.
export const makeFakeChatOpenAi = (...answers: FakeChatAnswer[]): FakeChatOpenAi => {
  const fake: FakeChatOpenAi = {
    answers,
    requests: [],
    http: (async (url: string | URL | Request, init: RequestInit = {}) => {
      const body = JSON.parse(String(init.body)) as {
        model: unknown;
        messages?: PromptMessage[];
        input?: PromptMessage[];
        prompt_cache_key: unknown;
        stream: unknown;
        max_completion_tokens?: unknown;
        max_output_tokens?: unknown;
        tools?: unknown;
      };
      const responses = String(url).endsWith("/v1/responses");
      fake.requests.push({
        url: String(url),
        model: body.model,
        messages: (responses ? body.input : body.messages) ?? [],
        cacheKey: body.prompt_cache_key,
        stream: body.stream,
        maxTokens: responses ? body.max_output_tokens : body.max_completion_tokens,
        ...(body.tools === undefined ? {} : { tools: body.tools }),
      });
      const answer = fake.answers.length > 1 ? fake.answers.shift()! : fake.answers[0]!;
      if ("status" in answer) {
        return new Response(JSON.stringify({ error: { message: "refused" } }), {
          status: answer.status,
          headers: answer.retryAfter === undefined ? {} : { "retry-after": answer.retryAfter },
        });
      }
      const content = typeof answer.reply === "string" ? answer.reply : JSON.stringify(answer.reply);
      const chunks: string[] = responses ? responsesChunks(content, answer) : [];
      for (let start = 0; !responses && start < content.length; start += 7) {
        chunks.push(`data: ${JSON.stringify({ choices: [{ delta: { content: content.slice(start, start + 7) } }] })}\n\n`);
      }
      if (!responses) {
        chunks.push(
          `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: answer.finishReason ?? "stop" }] })}\n\n`,
          `data: ${JSON.stringify({ choices: [], usage: answer.usage ?? CHAT_USAGE })}\n\n`,
          "data: [DONE]\n\n",
        );
      }
      const encoder = new TextEncoder();
      return new Response(
        new ReadableStream({
          start(controller) {
            for (const chunk of chunks) {
              controller.enqueue(encoder.encode(chunk));
            }
            controller.close();
          },
        }),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      );
    }) as unknown as typeof fetch,
  };
  return fake;
};
