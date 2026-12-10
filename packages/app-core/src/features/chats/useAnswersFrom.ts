import { useCallback, useState } from "react";
import type { ChatAnswerSources } from "@overview/domain";
import { libraryAccountIdOf } from "../sync/types/SyncConnection.js";
import { useSyncConnection } from "../sync/useSyncConnection.js";
import { readAnswersFrom, writeAnswersFrom } from "./answersFromStorage.js";

export const useAnswersFrom = () => {
  const accountId = libraryAccountIdOf(useSyncConnection().connection);
  const [chosen, setChosen] = useState<{ accountId: string | null; mode: ChatAnswerSources }>(() => ({
    accountId,
    mode: readAnswersFrom(accountId),
  }));
  const mode = chosen.accountId === accountId ? chosen.mode : readAnswersFrom(accountId);
  const choose = useCallback(
    (next: ChatAnswerSources) => {
      setChosen({ accountId, mode: next });
      writeAnswersFrom(accountId, next);
    },
    [accountId],
  );
  return { mode, choose };
};
