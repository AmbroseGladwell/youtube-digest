import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { SPOKEN_SELECTOR } from "../../../chats/readAloud/useFollowReading.js";
import type { RecipePart, RecipePartsMemory } from "./useRecipePartsMemory.js";

const COMFORTABLE_TOP = 0.15;
const COMFORTABLE_BOTTOM = 0.7;

const stuckAtOf = (sentinel: HTMLElement, bar: HTMLElement): number =>
  sentinel.getBoundingClientRect().top + window.scrollY - (Number.parseFloat(getComputedStyle(bar).top) || 0);

// Design 447c: each part keeps its own place once the rows are stuck; switching lands with them still stuck.
export const useRecipePartsPlace = (
  memory: RecipePartsMemory,
  shown: RecipePart,
  landOnSpoken: boolean,
  panels: RefObject<Map<RecipePart, HTMLDivElement>>,
) => {
  const sentinel = useRef<HTMLDivElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const [stuck, setStuck] = useState(false);
  const wasStuck = useRef(false);
  const shownNow = useRef(shown);
  const first = useRef(true);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (sentinel.current === null || bar.current === null) {
        return;
      }
      const sticks = getComputedStyle(bar.current).position === "sticky";
      const offset = window.scrollY - stuckAtOf(sentinel.current, bar.current);
      const isStuck = sticks && offset > 1;
      memory.offsets[shownNow.current] = isStuck ? offset : 0;
      wasStuck.current = isStuck;
      setStuck(isStuck);
    };
    const schedule = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(measure);
      }
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [memory]);

  useLayoutEffect(() => {
    shownNow.current = shown;
    if (first.current) {
      first.current = false;
      return;
    }
    if (sentinel.current === null || bar.current === null || !wasStuck.current) {
      return;
    }
    const stuckAt = stuckAtOf(sentinel.current, bar.current);
    window.scrollTo({ top: stuckAt + Math.max(landOnSpoken ? 0 : memory.offsets[shown], 2), behavior: "instant" });
    const spoken = landOnSpoken ? panels.current.get(shown)?.querySelector<HTMLElement>(SPOKEN_SELECTOR) : null;
    if (spoken == null) {
      return;
    }
    const { top, bottom } = spoken.getBoundingClientRect();
    if (top < window.innerHeight * COMFORTABLE_TOP || bottom > window.innerHeight * COMFORTABLE_BOTTOM) {
      spoken.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [shown]);

  return { sentinel, bar, stuck };
};
