import { useRef } from "react";
import { NavigationType, useLocation, useNavigationType } from "react-router";
import { EMPTY_HISTORY_TRAIL, advanceHistoryTrail, type HistoryMove, type HistoryTrail } from "./historyTrail.js";

const moveOf = (type: NavigationType): HistoryMove => {
  if (type === NavigationType.Push) {
    return "PUSH";
  }
  return type === NavigationType.Replace ? "REPLACE" : "POP";
};

export const useHistoryTrail = (): HistoryTrail => {
  const location = useLocation();
  const type = useNavigationType();
  const trail = useRef(EMPTY_HISTORY_TRAIL);
  if (trail.current.entries[trail.current.index]?.key !== location.key) {
    trail.current = advanceHistoryTrail(trail.current, moveOf(type), {
      key: location.key,
      pathname: location.pathname,
      search: location.search,
    });
  }
  return trail.current;
};
