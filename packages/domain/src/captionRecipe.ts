import { withoutCaptionClutter } from "./captionWords.js";
import { looksLikeRecipePart } from "./looksLikeRecipePart.js";
import type { Recipe, RecipeStep } from "./Recipe.js";
import { recipeFactsInLines } from "./recipeFactsInLines.js";
import { recipePartNamed, type RecipePart } from "./recipePartNamed.js";
import { tidyIngredient } from "./tidyIngredient.js";

interface Line {
  text: string;
  number: number | null;
  afterBlank: boolean;
}

interface Heading {
  part: RecipePart;
  at: number;
  aside: string | null;
}

interface Section {
  heading: Heading;
  items: RecipeStep[];
}

const KEYCAP = /^\s*(\d{1,2})\uFE0F?\u20E3\s*/u;
const NUMBERED = /^(?:step\s*)?(\d{1,2})\s*[.):](?:\s+|(?=\p{L}))|^step\s+(\d{1,2})\s*[-–—]?\s*/iu;
const BULLET = /^[\s•·▪■□●○◦‣⁃∙*+\-–—>→✓✔☐]+/u;
const ASIDE = /\(([^)]*)\)/;
const FACT_SEPARATOR = /\s+[|•·]\s+/;
const MOST_WORDS_IN_A_GROUP = 6;
const STOP_HEADING = /^(notes?|tips?|top tips?|storage|to store|serving suggestions?|nutrition( info| information| per serving)?)$/;
const FEWEST_WORDS_IN_A_STEP = 4;

const tidied = (text: string): string => text.replace(/\s+/g, " ").trim();

const linesOf = (caption: string): Line[] => {
  const lines: Line[] = [];
  let afterBlank = false;
  for (const raw of caption.split("\n")) {
    const keycap = KEYCAP.exec(raw);
    const cleaned = tidied(withoutCaptionClutter(keycap === null ? raw : raw.slice(keycap[0].length)));
    const numbered = keycap === null ? NUMBERED.exec(cleaned) : null;
    const text = tidied((numbered === null ? cleaned : cleaned.slice(numbered[0].length)).replace(BULLET, ""));
    if (text === "") {
      afterBlank = true;
      continue;
    }
    const number = keycap?.[1] ?? numbered?.[1] ?? numbered?.[2];
    lines.push({ text, number: number === undefined ? null : Number(number), afterBlank });
    afterBlank = false;
  }
  return lines;
};

const nameOf = (text: string): string =>
  text
    .replace(ASIDE, " ")
    .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")
    .toLowerCase();

const headingAt = (line: Line, at: number): Heading | null => {
  const part = line.number === null ? recipePartNamed(nameOf(line.text)) : null;
  return part === null ? null : { part, at, aside: ASIDE.exec(line.text)?.[1]?.trim() || null };
};

const isStop = (line: Line): boolean => line.number === null && STOP_HEADING.test(nameOf(line.text));

const isGroup = (line: Line): boolean =>
  line.number === null && line.text.endsWith(":") && line.text.split(" ").length <= MOST_WORDS_IN_A_GROUP;

const groupName = (line: Line): string => line.text.replace(/:$/, "").trim();

const ingredientsUnder = (lines: Line[]): RecipeStep[] =>
  lines.filter((line) => !isGroup(line)).map((line) => ({ text: tidyIngredient(line.text), group: null }));

const numberedSteps = (lines: Line[]): RecipeStep[] => {
  const steps: RecipeStep[] = [];
  let group: string | null = null;
  let last: Line | null = null;
  for (const line of lines) {
    if (isGroup(line)) {
      group = groupName(line);
      last = null;
    } else if (line.number !== null) {
      steps.push({ text: line.text, group });
      last = line;
    } else if (last !== null && !line.afterBlank) {
      const step = steps.at(-1)!;
      steps[steps.length - 1] = { ...step, text: `${step.text} ${line.text}` };
    } else {
      last = null;
    }
  }
  return steps;
};

const writtenSteps = (lines: Line[]): RecipeStep[] => {
  const steps: RecipeStep[] = [];
  let group: string | null = null;
  for (const line of lines) {
    if (isGroup(line)) {
      group = groupName(line);
    } else {
      steps.push({ text: line.text, group });
    }
  }
  while (steps.length > 0 && steps.at(-1)!.text.split(" ").length < FEWEST_WORDS_IN_A_STEP) {
    steps.pop();
  }
  return steps;
};

const methodUnder = (lines: Line[]): RecipeStep[] =>
  lines.some((line) => line.number !== null) ? numberedSteps(lines) : writtenSteps(lines);

const sectionUnder = (lines: Line[], heading: Heading, ends: number): Section => {
  const under = lines.slice(heading.at + 1, ends);
  return { heading, items: heading.part === "ingredients" ? ingredientsUnder(under) : methodUnder(under) };
};

const sameItems = (a: Section, b: Section): boolean => JSON.stringify(a.items) === JSON.stringify(b.items);

const theOnly = (sections: Section[]): Section | null => {
  const [first] = sections;
  return first !== undefined && sections.every((section) => sameItems(section, first)) ? first : null;
};

const factLines = (lines: Line[], headings: Heading[], method: Heading): string[] => [
  ...lines.slice(0, method.at).flatMap(({ text }) => text.split(FACT_SEPARATOR)),
  ...headings.flatMap(({ aside }) => (aside === null ? [] : [aside])),
];

// Read in code, never by a model: docs/features/recipe-notes.md, "Recipes in posts".
export const captionRecipe = (caption: string): Recipe | null => {
  const lines = linesOf(caption);
  const headings = lines.flatMap((line, at) => headingAt(line, at) ?? []);
  const boundaries = [...headings.map(({ at }) => at), ...lines.flatMap((line, at) => (isStop(line) ? [at] : [])), lines.length];
  const sections = headings
    .map((heading) => sectionUnder(lines, heading, Math.min(...boundaries.filter((at) => at > heading.at))))
    .filter(({ heading, items }) =>
      looksLikeRecipePart(
        heading.part,
        items.map(({ text }) => text),
      ),
    );
  const ingredients = theOnly(sections.filter(({ heading }) => heading.part === "ingredients"));
  const method = theOnly(sections.filter(({ heading }) => heading.part === "method"));
  if (ingredients === null || method === null || method.heading.at < ingredients.heading.at) {
    return null;
  }
  return {
    ingredients: ingredients.items.map(({ text }) => text),
    steps: method.items,
    ...recipeFactsInLines(factLines(lines, headings, method.heading)),
  };
};
