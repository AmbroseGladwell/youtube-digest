import type { RecipePart } from "./recipePartNamed.js";

const QUANTITY =
  /\d|[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\b(pinch|handful|bunch|sprigs?|cloves?|knob|splash|dash|drizzle|cans?|tins?|tbsp|tsp|cups?|to taste|to serve)\b/i;
const FEWEST_WORDS_IN_A_STEP = 4;

// At least half its lines fit: docs/features/recipe-notes.md, "Read from the page itself".
export const looksLikeRecipePart = (part: RecipePart, lines: readonly string[]): boolean => {
  const fitting =
    part === "ingredients"
      ? lines.filter((line) => QUANTITY.test(line))
      : lines.filter((line) => line.split(" ").length >= FEWEST_WORDS_IN_A_STEP);
  return lines.length > 0 && fitting.length * 2 >= lines.length;
};
