import { useRef } from "react";

export type RecipePart = "ingredients" | "method";

export interface RecipePartsMemory {
  chosen: RecipePart;
  offsets: Record<RecipePart, number>;
}

const fresh = (): RecipePartsMemory => ({ chosen: "ingredients", offsets: { ingredients: 0, method: 0 } });

// Held by the page, so the Overview tab's remount keeps the place; a new visit or overview starts on Ingredients.
export const useRecipePartsMemory = (overviewKey: string): RecipePartsMemory => {
  const memories = useRef(new Map<string, RecipePartsMemory>());
  let memory = memories.current.get(overviewKey);
  if (memory === undefined) {
    memory = fresh();
    memories.current.clear();
    memories.current.set(overviewKey, memory);
  }
  return memory;
};
