import { z } from "zod";
import { OverviewId, ProjectId, TopicId } from "./Brands.js";

export const MAX_CHAT_QUESTION_LENGTH = 2_000;
export const MAX_CHAT_PINS = 20;

// docs/features/chats.md, "Answering from the web".
export const CHAT_ANSWER_SOURCES = ["source", "both", "web"] as const;
export const ChatAnswerSources = z.enum(CHAT_ANSWER_SOURCES);
export type ChatAnswerSources = z.infer<typeof ChatAnswerSources>;

// docs/features/chats.md, "Other overviews".
export const ChatQuestionRequest = z.object({
  conversationId: z.uuid(),
  text: z.string().trim().min(1).max(MAX_CHAT_QUESTION_LENGTH),
  pins: z
    .object({
      overviews: z.array(OverviewId).max(MAX_CHAT_PINS).default([]),
      projects: z.array(ProjectId).max(MAX_CHAT_PINS).default([]),
      topics: z.array(TopicId).max(MAX_CHAT_PINS).default([]),
    })
    .default({ overviews: [], projects: [], topics: [] }),
  setAside: z.array(OverviewId).max(MAX_CHAT_PINS).default([]),
  // Search my library (OV-354): off, only what the reader pinned is read.
  searchLibrary: z.boolean().default(true),
  answersFrom: ChatAnswerSources.default("source"),
});
export type ChatQuestionRequest = z.infer<typeof ChatQuestionRequest>;
export type ChatQuestionInput = z.input<typeof ChatQuestionRequest>;
