import { CHAT_ANSWER_SOURCES, type ChatAnswerSources } from "@overview/domain";

const NO_ACCOUNT = "noAccount";

const storageKey = (accountId: string | null) => `overview.answersFrom.${accountId ?? NO_ACCOUNT}`;

// Kept for new chats on this device and account: docs/features/chats.md, "Where answers come from".
export const readAnswersFrom = (accountId: string | null, storage: Storage = globalThis.localStorage): ChatAnswerSources => {
  try {
    const saved = storage.getItem(storageKey(accountId));
    return CHAT_ANSWER_SOURCES.find((mode) => mode === saved) ?? "source";
  } catch {
    return "source";
  }
};

export const writeAnswersFrom = (accountId: string | null, mode: ChatAnswerSources, storage: Storage = globalThis.localStorage): void => {
  try {
    storage.setItem(storageKey(accountId), mode);
  } catch {
    // A device that won't store it still answers this question from the choice.
  }
};

export const forgetAnswersFrom = (accountId: string, storage: Storage = globalThis.localStorage): void => {
  try {
    storage.removeItem(storageKey(accountId));
  } catch {
    return;
  }
};
