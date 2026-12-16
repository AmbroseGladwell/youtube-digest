import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { SPOKEN_SELECTOR } from "../../../chats/readAloud/useFollowReading.js";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { useCitedOverviewPart } from "../../../chats/CitedOverviewPartContext.js";
import { useTabIndicator } from "../ReaderTabs/useTabIndicator.js";
import type { RecipePart, RecipePartsMemory } from "./useRecipePartsMemory.js";
import { useRecipePartsPlace } from "./useRecipePartsPlace.js";
import styles from "./RecipeParts.module.scss";
import { recipePartsTestIds } from "./RecipePartsTestIds.js";

export interface RecipePartsProps {
  memory: RecipePartsMemory;
  underTabs: boolean;
  ingredientCount: number;
  stepCount: number;
  reading: RecipePart | null;
  reachedStep: number | null;
  cook: ReactNode;
  ingredients: (following: boolean) => ReactNode;
  method: (following: boolean) => ReactNode;
  onSwitched: (part: RecipePart) => void;
  onFollowResumed: () => void;
}

const PARTS: readonly RecipePart[] = ["ingredients", "method"];
const LABEL: Record<RecipePart, string> = { ingredients: "Ingredients", method: "Method" };

const countName = (part: RecipePart, count: number): string => {
  if (part === "ingredients") {
    return `${count} ${count === 1 ? "ingredient" : "ingredients"}`;
  }
  return `${count} ${count === 1 ? "step" : "steps"}`;
};

const citedRecipePart = (part: string | undefined): RecipePart | null => {
  if (part === "ingredient") {
    return "ingredients";
  }
  return part === "method" ? "method" : null;
};

interface Seen {
  cited: number | null;
  reached: number | null;
  reading: RecipePart | null;
}

// Design 447a–447k: docs/features/recipe-notes.md, "On a phone: Ingredients | Method".
export const RecipeParts = ({
  memory,
  underTabs,
  ingredientCount,
  stepCount,
  reading,
  reachedStep,
  cook,
  ingredients,
  method,
  onSwitched,
  onFollowResumed,
}: RecipePartsProps) => {
  const id = useId();
  const cited = useCitedOverviewPart();
  const [chosen, setChosen] = useState<RecipePart>(memory.chosen);
  const [lost, setLost] = useState(false);
  const [said, setSaid] = useState("");
  const [seen, setSeen] = useState<Seen>({ cited: cited?.followed ?? null, reached: reachedStep, reading });
  const [backTo, setBackTo] = useState(0);
  const counts: Record<RecipePart, number> = { ingredients: ingredientCount, method: stepCount };

  const citedFollowed = cited?.followed ?? null;
  if (seen.cited !== citedFollowed || seen.reached !== reachedStep || seen.reading !== reading) {
    let next = chosen;
    const citedPart = citedRecipePart(cited?.part);
    if (seen.cited !== citedFollowed && citedPart !== null) {
      next = citedPart;
    }
    if (seen.reached !== reachedStep && reachedStep !== null) {
      next = "method";
    }
    if (seen.reading !== reading) {
      if (reading === null) {
        setLost(false);
        setSaid("");
      } else if (!lost && reading !== chosen) {
        next = reading;
        setSaid(LABEL[reading]);
      }
    }
    setSeen({ cited: citedFollowed, reached: reachedStep, reading });
    if (next !== chosen) {
      setChosen(next);
    }
  }

  const panels = useRef(new Map<RecipePart, HTMLDivElement>());
  const place = useRecipePartsPlace(memory, chosen, reading !== null && !lost && reading === chosen, panels);
  const indicator = useTabIndicator(chosen, PARTS);
  const tabs = useRef(new Map<RecipePart, HTMLButtonElement>());

  useEffect(() => {
    memory.chosen = chosen;
  }, [memory, chosen]);

  useEffect(() => {
    if (reading === null || lost) {
      return;
    }
    const away = () => setLost(true);
    const keyed = (event: globalThis.KeyboardEvent) => {
      if (["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "].includes(event.key) && event.target === document.body) {
        away();
      }
    };
    window.addEventListener("wheel", away, { passive: true });
    window.addEventListener("touchmove", away, { passive: true });
    window.addEventListener("keydown", keyed);
    return () => {
      window.removeEventListener("wheel", away);
      window.removeEventListener("touchmove", away);
      window.removeEventListener("keydown", keyed);
    };
  }, [reading, lost]);

  useLayoutEffect(() => {
    if (backTo === 0) {
      return;
    }
    panels.current.get(chosen)?.querySelector<HTMLElement>(SPOKEN_SELECTOR)?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [backTo]);

  const choose = (part: RecipePart) => {
    if (part === chosen) {
      return;
    }
    onSwitched(part);
    if (reading !== null && part !== reading) {
      setLost(true);
    }
    setChosen(part);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const next = PARTS[(PARTS.indexOf(chosen) + (event.key === "ArrowRight" ? 1 : PARTS.length - 1)) % PARTS.length]!;
    choose(next);
    tabs.current.get(next)?.focus();
  };

  const back = () => {
    if (reading === null) {
      return;
    }
    onFollowResumed();
    setLost(false);
    setChosen(reading);
    setBackTo((count) => count + 1);
  };

  const tabId = (part: RecipePart) => `${id}-tab-${part}`;
  const panelId = (part: RecipePart) => `${id}-panel-${part}`;

  return (
    <>
      {cook}
      <div ref={place.sentinel} className={styles.sentinel} aria-hidden="true" />
      <div
        ref={place.bar}
        className={`${styles.bar} ${underTabs ? "" : styles.barAlone} ${place.stuck ? styles.barStuck : ""}`}
        data-sticky-fade={place.stuck ? "" : undefined}
        data-testid={recipePartsTestIds.bar}
      >
        <div className={styles.track} role="tablist" aria-label="Recipe parts">
          {PARTS.map((part) => {
            const count = counts[part];
            return (
              <button
                key={part}
                type="button"
                role="tab"
                id={tabId(part)}
                ref={(element) => {
                  indicator.tabRef[part](element);
                  if (element) {
                    tabs.current.set(part, element);
                  } else {
                    tabs.current.delete(part);
                  }
                }}
                aria-selected={part === chosen}
                aria-controls={panelId(part)}
                aria-label={count > 0 ? `${LABEL[part]}, ${countName(part, count)}` : LABEL[part]}
                tabIndex={part === chosen ? 0 : -1}
                className={`${styles.tab} ${part === chosen ? styles.tabActive : ""}`}
                onClick={() => choose(part)}
                onKeyDown={onKeyDown}
                data-testid={recipePartsTestIds.tab(part)}
              >
                <span className={styles.label}>{LABEL[part]}</span>
                {count > 0 && <small className={styles.count}>{count}</small>}
              </button>
            );
          })}
          <span
            className={styles.indicator}
            aria-hidden="true"
            style={{ "--tab-offset": `${indicator.offset}px`, "--tab-width": `${indicator.width}px` } as CSSProperties}
          />
        </div>
        {lost && reading !== null && (
          <button type="button" className={styles.back} onClick={back} data-testid={recipePartsTestIds.back}>
            <StrokeIcon name="arrowDown" size={13} />
            Back to where it’s reading
          </button>
        )}
      </div>
      {PARTS.map((part) => (
        <div
          key={part}
          ref={(element) => {
            if (element) {
              panels.current.set(part, element);
            } else {
              panels.current.delete(part);
            }
          }}
          role="tabpanel"
          id={panelId(part)}
          aria-labelledby={tabId(part)}
          hidden={part !== chosen}
          data-testid={recipePartsTestIds.panel(part)}
        >
          {part === "ingredients" ? ingredients(!lost) : method(!lost)}
        </div>
      ))}
      <p className={styles.said} aria-live="polite" data-testid={recipePartsTestIds.said}>
        {said}
      </p>
    </>
  );
};
