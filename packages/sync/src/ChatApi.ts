import type {
  ChatQuestionInput,
  ChatSpeechEvent,
  ChatStreamEvent,
  ChatUsage,
  ProjectId,
  SuggestedQuestionRefreshStatus,
  SuggestedQuestionScope,
} from "@overview/domain";

export type ChatOutcome = Extract<ChatStreamEvent, { type: "answered" | "failed" }>;
export type AskOwner = { kind: "library" } | { kind: "project"; id: ProjectId };
export type AskQuestionInput = Pick<ChatQuestionInput, "conversationId" | "text" | "pins" | "setAside" | "answersFrom">;

export type ChatProgress = Extract<ChatStreamEvent, { type: "sources" | "section" | "picking" | "picked" | "searching" | "reading" }>;

// A refusal before the answer starts throws the API's own error (docs/features/chats.md, "Asking").
export interface ChatApi {
  ask(
    overviewId: string,
    question: ChatQuestionInput,
    onText: (text: string) => void,
    signal?: AbortSignal,
    onProgress?: (event: ChatProgress) => void,
  ): Promise<ChatOutcome>;
  askOver(
    owner: AskOwner,
    question: AskQuestionInput,
    onText: (text: string) => void,
    signal?: AbortSignal,
    onProgress?: (event: ChatProgress) => void,
  ): Promise<ChatOutcome>;
  usage(): Promise<ChatUsage>;
  // Read aloud: docs/features/chat-read-aloud.md, "The live lane". Refusals throw the API's error.
  speak(chatId: string, message: number, onEvent: (event: ChatSpeechEvent) => void, signal?: AbortSignal): Promise<void>;
  // False when this server has no voice, so the controls can hide.
  warmSpeech(): Promise<boolean>;
  refreshSuggestedQuestions(scope: SuggestedQuestionScope): Promise<SuggestedQuestionRefreshStatus>;
}
