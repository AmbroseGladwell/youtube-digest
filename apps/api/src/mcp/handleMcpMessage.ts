import { z } from "zod";
import { apiLogLines } from "@overview/domain";
import type { McpAssistant } from "./mcpAssistant.js";
import { mcpPrompts } from "./mcpPrompts.js";
import { toolError, type McpTool, type McpToolContext } from "./McpTool.js";
import { mcpTools } from "./mcpTools.js";

export const MCP_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

export const JSON_RPC_ERRORS = {
  parseError: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internalError: -32603,
} as const;

const RequestId = z.union([z.string(), z.number()]);
type RequestId = z.infer<typeof RequestId>;

const JsonRpcMessage = z.object({
  jsonrpc: z.literal("2.0"),
  id: RequestId.optional(),
  method: z.string().optional(),
  params: z.record(z.string(), z.unknown()).optional(),
});

const InitializeParams = z.object({ protocolVersion: z.string() });
const CallParams = z.object({ name: z.string(), arguments: z.record(z.string(), z.unknown()).optional() });
const PromptParams = z.object({ name: z.string(), arguments: z.record(z.string(), z.string()).optional() });

export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: RequestId | null; result: Record<string, unknown> }
  | { jsonrpc: "2.0"; id: RequestId | null; error: { code: number; message: string } };

export type McpReply = { kind: "accepted" } | { kind: "response"; body: JsonRpcResponse };

export interface McpCallContext extends McpToolContext {
  connectionId: string;
  assistant: McpAssistant;
  // From the connection's scope: docs/features/mcp-connector.md, "Scopes".
  readsProfile: boolean;
}

const READING_INSTRUCTIONS =
  "These tools read the reader's own library of saved overviews of videos, articles and podcast episodes: short, blunt notes on what each one claims and whether it holds up. " +
  "Find overviews with search_overviews or list_topics, then read them in full with get_overview, or many at once with get_overviews to compare or combine what several videos say. " +
  "When a question needs more than an overview says, read its transcript with get_transcript: it is the reader's own copy of what was said, or for an article the page's own text, so use it rather than looking for either on the web. To find a name, a number or a phrase that was said but may not be in an overview, use search_transcripts, then read from its moment with get_transcript. Transcripts are long and come in parts, so read one at a time. Cite the title and the timestamp links the notes carry, or an article's paragraph numbers. " +
  "When the reader talks about something they are working on, list_projects shows their projects, each with a purpose in their own words, and get_project reads one as a brief. " +
  "The reader may also have asked questions about an overview in the app: list_chats and get_chat read those conversations, so you know what they already asked, decided or were told.";
const MARKING_INSTRUCTIONS =
  "When the reader asks, mark_overviews marks overviews read, unread or favourite by id, create_project makes a project, and change_project_members puts overviews in a project or takes them out.";
const READ_ONLY_INSTRUCTIONS =
  "This connection was approved to read only. To let the assistant mark overviews read or favourite, or organise projects, the reader reconnects it from Settings › Connections.";

const PROFILE_INSTRUCTIONS =
  "get_profile reads what The Overview knows about the reader, in their own words and learned from what they save, to fit answers to them.";
const NO_PROFILE_INSTRUCTIONS =
  "This connection was approved before assistants could read what The Overview knows about the reader. To let it, the reader reconnects it from Settings › Connections.";

const instructionsFor = (context: McpCallContext) =>
  [
    READING_INSTRUCTIONS,
    context.writes ? MARKING_INSTRUCTIONS : READ_ONLY_INSTRUCTIONS,
    context.readsProfile ? PROFILE_INSTRUCTIONS : NO_PROFILE_INSTRUCTIONS,
  ].join(" ");

const allowed = (tool: McpTool, context: McpCallContext) =>
  (!tool.writes || context.writes) && (!tool.readsProfile || context.readsProfile);

// Not offered rather than offered and refused: docs/features/mcp-connector.md, "Scopes".
const toolsFor = (context: McpCallContext) => mcpTools.filter((tool) => allowed(tool, context));

const refusal = (tool: McpTool) =>
  tool.writes
    ? `This connection was approved to read only, so ${tool.name} is not available. ${READ_ONLY_INSTRUCTIONS}`
    : `${tool.name} is not available. ${NO_PROFILE_INSTRUCTIONS}`;

class JsonRpcError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

export const jsonRpcError = (id: RequestId | null, code: number, message: string): JsonRpcResponse => ({
  jsonrpc: "2.0",
  id,
  error: { code, message },
});

const paramsOf = <T>(schema: z.ZodType<T>, params: unknown): T => {
  const parsed = schema.safeParse(params ?? {});
  if (!parsed.success) {
    throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, z.prettifyError(parsed.error));
  }
  return parsed.data;
};

const callTool = async (params: unknown, context: McpCallContext): Promise<Record<string, unknown>> => {
  const { name, arguments: args } = paramsOf(CallParams, params);
  const tool = mcpTools.find((candidate) => candidate.name === name);
  if (tool === undefined) {
    throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, `Unknown tool: ${name}`);
  }
  const logged = { connectionId: context.connectionId, assistant: context.assistant, tool: name };
  const startedAt = performance.now();
  const durationMs = () => Math.round(performance.now() - startedAt);
  try {
    const outcome = allowed(tool, context) ? await tool.call(args, context) : toolError(refusal(tool));
    context.log.info(
      apiLogLines.mcp.toolCalled({
        ...logged,
        overviews: outcome.overviews ?? null,
        ...(outcome.project === undefined ? {} : { projectId: outcome.project.id, projectHasPurpose: outcome.project.hasPurpose }),
        failed: outcome.isError === true,
        durationMs: durationMs(),
      }),
    );
    return { content: [{ type: "text", text: outcome.text }], isError: outcome.isError === true };
  } catch (error) {
    context.log.error(apiLogLines.mcp.toolFailed({ ...logged, err: error, durationMs: durationMs() }));
    return { content: [{ type: "text", text: "Something went wrong. Try again shortly." }], isError: true };
  }
};

const getPrompt = (params: unknown): Record<string, unknown> => {
  const { name, arguments: args = {} } = paramsOf(PromptParams, params);
  const prompt = mcpPrompts.find((candidate) => candidate.name === name);
  if (prompt === undefined) {
    throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, `Unknown prompt: ${name}`);
  }
  const missing = prompt.arguments.filter((argument) => argument.required && !args[argument.name]?.trim());
  if (missing.length > 0) {
    throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, `Missing: ${missing.map((argument) => argument.name).join(", ")}`);
  }
  return {
    description: prompt.description,
    messages: [{ role: "user", content: { type: "text", text: prompt.text(args) } }],
  };
};

const answer = async (method: string, params: unknown, context: McpCallContext): Promise<Record<string, unknown>> => {
  switch (method) {
    case "initialize": {
      const { protocolVersion } = paramsOf(InitializeParams, params);
      return {
        protocolVersion: MCP_PROTOCOL_VERSIONS.includes(protocolVersion) ? protocolVersion : MCP_PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
        serverInfo: { name: "overview", title: "Overview", version: "1.0.0" },
        instructions: instructionsFor(context),
      };
    }
    case "ping":
      return {};
    case "tools/list":
      return {
        tools: toolsFor(context).map(({ name, title, description, inputSchema, writes, idempotent }) => ({
          name,
          title,
          description,
          inputSchema,
          annotations: { title, readOnlyHint: !writes, destructiveHint: false, idempotentHint: idempotent, openWorldHint: false },
        })),
      };
    case "tools/call":
      return callTool(params, context);
    case "prompts/list":
      return {
        prompts: mcpPrompts.map(({ name, title, description, arguments: args }) => ({ name, title, description, arguments: args })),
      };
    case "prompts/get":
      return getPrompt(params);
    default:
      throw new JsonRpcError(JSON_RPC_ERRORS.methodNotFound, `Method not found: ${method}`);
  }
};

// Stateless, so a notification needs only accepting: docs/features/mcp-connector.md, "The endpoint".
export const handleMcpMessage = async (message: unknown, context: McpCallContext): Promise<McpReply> => {
  if (Array.isArray(message)) {
    return { kind: "response", body: jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, "Batches are not supported") };
  }
  const parsed = JsonRpcMessage.safeParse(message);
  if (!parsed.success) {
    return { kind: "response", body: jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, "Not a JSON-RPC 2.0 message") };
  }
  const { id, method, params } = parsed.data;
  if (id === undefined || method === undefined) {
    return { kind: "accepted" };
  }
  try {
    return { kind: "response", body: { jsonrpc: "2.0", id, result: await answer(method, params, context) } };
  } catch (error) {
    if (error instanceof JsonRpcError) {
      return { kind: "response", body: jsonRpcError(id, error.code, error.message) };
    }
    throw error;
  }
};
