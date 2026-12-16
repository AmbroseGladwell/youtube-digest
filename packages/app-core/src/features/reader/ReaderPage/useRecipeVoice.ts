import { useEffect, useState } from "react";
import { INGREDIENTS_SECTION, METHOD_SECTION, type NoteLine, type RecipeAction } from "@overview/domain";
import type { OverviewPageAnalytics } from "../../analytics/bindOverviewId.js";
import { usePlayer } from "../../player/PlayerContext.js";
import type { PlayerTrack } from "../../player/types/PlayerTrack.js";
import type { RecipeListVoice } from "../components/RecipeMethod/RecipeReadAloud.js";
import type { RecipePart } from "../components/RecipeParts/useRecipePartsMemory.js";
import type { NotePlayer } from "./useNotePlayer.js";

export interface RecipeVoice {
  ingredients: RecipeListVoice;
  method: RecipeListVoice;
  nowReading: string | null;
  release: () => void;
  methodAction: number | null;
  readAction: (action: number) => void;
  holdAt: (action: number) => void;
}

interface Stretch {
  first: number;
  last: number;
}

const itemLinesStretchOf = (lines: readonly NoteLine[], section: string): Stretch | null => {
  const indexes = lines.flatMap((line, index) => (line.section === section && !line.heading ? [index] : []));
  return indexes.length === 0 ? null : { first: indexes[0]!, last: indexes.at(-1)! };
};

const NO_VOICE: RecipeListVoice = {
  activeIndex: null,
  reading: false,
  speaking: false,
  onPress: () => undefined,
  onSelect: () => undefined,
};

// How a recipe is read aloud: docs/features/recipe-notes.md, "Reading aloud".
export const useRecipeVoice = (
  track: PlayerTrack | null,
  lines: readonly NoteLine[],
  actions: readonly RecipeAction[],
  stepCount: number,
  notePlayer: NotePlayer,
  analytics: OverviewPageAnalytics,
): RecipeVoice | null => {
  const engine = usePlayer();
  const [stopAfter, setStop] = useState<number | null>(null);
  const { activeIndex, playing } = notePlayer;
  const ended = notePlayer.snapshot.status === "ended";
  const setStopAfter = (line: number | null) => {
    setStop(line);
    engine.stopAfterLine(line);
  };

  // The engine stops at the line's end itself; this only forgets a stop the voice has gone past.
  useEffect(() => {
    if (stopAfter === null) {
      return;
    }
    if (ended || activeIndex > stopAfter) {
      setStop(null);
      engine.stopAfterLine(null);
    }
  }, [activeIndex, stopAfter, ended, engine]);

  const ingredients = itemLinesStretchOf(lines, INGREDIENTS_SECTION);
  const method = itemLinesStretchOf(lines, METHOD_SECTION);
  if (track === null || ingredients === null) {
    return null;
  }

  const within = (stretch: Stretch) => activeIndex >= stretch.first && activeIndex <= stretch.last;
  const voiceOf = (stretch: Stretch | null): RecipeListVoice => {
    if (stretch === null) {
      return NO_VOICE;
    }
    const here = within(stretch);
    const reading = playing && here;
    return {
      activeIndex: here ? activeIndex - stretch.first : null,
      reading,
      speaking: reading,
      onPress: () => {
        if (reading) {
          notePlayer.pause();
          return;
        }
        engine.load(track, stretch.first);
        engine.seekLine(stretch.first);
        setStopAfter(stretch.last);
        engine.play("readAloud");
      },
      onSelect: (index) => {
        analytics.readAlong.lineChosen();
        if (stopAfter !== stretch.last) {
          setStopAfter(null);
        }
        notePlayer.selectLine(stretch.first + index);
      },
    };
  };

  const position = (stretch: Stretch) => `${activeIndex - stretch.first + 1} of ${stretch.last - stretch.first + 1}`;
  const nowReadingLine = (): string | null => {
    if (!playing) {
      return null;
    }
    if (method !== null && within(method)) {
      return `Method · step ${(actions[activeIndex - method.first]?.step ?? 0) + 1} of ${stepCount}`;
    }
    return within(ingredients) ? `Ingredients · ${position(ingredients)}` : null;
  };
  return {
    ingredients: voiceOf(ingredients),
    method: voiceOf(method),
    nowReading: nowReadingLine(),
    release: () => setStopAfter(null),
    methodAction: method !== null && within(method) ? activeIndex - method.first : null,
    readAction: (action) => {
      if (method === null) {
        return;
      }
      const line = method.first + action;
      engine.load(track, line);
      engine.seekLine(line);
      setStopAfter(line);
      engine.play("readAloud");
    },
    holdAt: (action) => {
      if (method === null) {
        return;
      }
      engine.load(track, method.first + action);
      engine.pause();
      engine.seekLine(method.first + action);
      setStopAfter(null);
    },
  };
};

export const recipeReadingPart = (voice: RecipeVoice | null): RecipePart | null => {
  if (voice?.method.reading === true) {
    return "method";
  }
  return voice?.ingredients.reading === true ? "ingredients" : null;
};
