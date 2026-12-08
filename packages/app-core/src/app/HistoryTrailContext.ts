import { createContext, useContext } from "react";
import { EMPTY_HISTORY_TRAIL, previousPathname, type HistoryTrail } from "../shell/AppShell/historyTrail.js";

const HistoryTrailContext = createContext<HistoryTrail>(EMPTY_HISTORY_TRAIL);

export const HistoryTrailProvider = HistoryTrailContext.Provider;

export const useHistoryTrailNow = (): HistoryTrail => {
  return useContext(HistoryTrailContext);
};

export const usePreviousPathname = (): string | null => {
  return previousPathname(useContext(HistoryTrailContext));
};
