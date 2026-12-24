import { tidyIngredient, type HiddenRecipe, type Recipe, type RecipeStep } from "@overview/domain";
import { isObject, linkedData, nameOf, typesOf, type JsonObject } from "./linkedData.js";
import { markupRecipe } from "./markupRecipe.js";
import { microdata } from "./microdata.js";

const inertBody = (document: Document, html: string): HTMLElement => {
  const { body } = document.implementation.createHTMLDocument("");
  body.innerHTML = html;
  return body;
};

const tidied = (text: string | null): string => (text ?? "").replace(/\s+/g, " ").trim();

const plainText = (document: Document, value: string): string => tidied(inertBody(document, value).textContent);

const BLANK_LINE = /(?:<br\s*\/?>\s*){2,}/i;
const LINE_BREAK = /<br\s*\/?>/gi;

const linesOf = (document: Document, element: Element): string[] =>
  element.innerHTML.split(BLANK_LINE).map((part) => inertBody(document, part.replace(LINE_BREAK, " ")).textContent ?? "");

const stepsWritten = (document: Document, written: string): string[] => {
  const body = inertBody(document, written);
  const blocks = [...body.querySelectorAll("li, p")].flatMap((block) => linesOf(document, block));
  return (blocks.length > 0 ? blocks : linesOf(document, body).flatMap((text) => text.split(/\n+/)))
    .map(tidied)
    .filter((step) => step !== "");
};

const methodSteps = (document: Document, value: unknown, group: string | null): RecipeStep[] => {
  if (typeof value === "string") {
    return stepsWritten(document, value).map((text) => ({ text, group }));
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry) => methodSteps(document, entry, group));
  }
  if (!isObject(value) || typesOf(value).includes("HowToTip")) {
    return [];
  }
  if (value.itemListElement !== undefined) {
    const isSection = typesOf(value).includes("HowToSection") && typeof value.name === "string";
    return methodSteps(document, value.itemListElement, isSection ? plainText(document, value.name as string) || group : group);
  }
  return methodSteps(document, value.text ?? value.name, group);
};

const ingredientsOf = (document: Document, node: JsonObject): string[] => {
  const listed = node.recipeIngredient ?? node.ingredients;
  return (Array.isArray(listed) ? listed : [listed])
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => tidyIngredient(plainText(document, entry)))
    .filter((entry) => entry !== "");
};

const MINUTES_IN_A_DAY = 24 * 60;

const minutesIn = (value: unknown): number | null => {
  if (typeof value !== "string") {
    return null;
  }
  const parts = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/i.exec(value.trim());
  if (parts === null) {
    return null;
  }
  const [, days = "0", hours = "0", minutes = "0"] = parts;
  return Number(days) * MINUTES_IN_A_DAY + Number(hours) * 60 + Number(minutes) || null;
};

const yieldOf = (document: Document, value: unknown): string | null => {
  const stated = (Array.isArray(value) ? value : [value])
    .map((entry) => (isObject(entry) ? entry.value : entry))
    .filter((entry): entry is string | number => typeof entry === "string" || typeof entry === "number")
    .map((entry) => plainText(document, String(entry)))
    .filter((entry) => entry !== "");
  return stated.find((entry) => /\p{L}/u.test(entry)) ?? stated[0] ?? null;
};

const recipeFrom = (document: Document, node: JsonObject): Recipe | null => {
  const ingredients = ingredientsOf(document, node);
  const steps = methodSteps(document, node.recipeInstructions, null);
  if (ingredients.length === 0 || steps.length === 0) {
    return null;
  }
  return {
    ingredients,
    steps,
    prepMinutes: minutesIn(node.prepTime),
    cookMinutes: minutesIn(node.cookTime),
    totalMinutes: minutesIn(node.totalTime),
    yield: yieldOf(document, node.recipeYield),
  };
};

const textNameOf = (document: Document, value: unknown): string | null => {
  const name = nameOf(value);
  return name === null ? null : plainText(document, name) || null;
};

const isHidden = ({ isAccessibleForFree: free }: JsonObject): boolean =>
  free === false || (typeof free === "string" && free.toLowerCase() === "false");

const NOT_READ_AS_TEXT = "script, style, template, noscript";

const lettersOnly = (text: string): string =>
  ` ${text
    .toLowerCase()
    .replace(/[^\p{L}]+/gu, " ")
    .trim()} `;

const pageText = (document: Document): string => {
  const body = document.body.cloneNode(true) as HTMLElement;
  body.querySelectorAll(NOT_READ_AS_TEXT).forEach((element) => element.remove());
  return lettersOnly(body.textContent ?? "");
};

const isMostlyOn = (text: string, lines: string[]): boolean =>
  lines.filter((line) => lettersOnly(line).trim() !== "" && text.includes(lettersOnly(line))).length * 2 >= lines.length;

// Why whole lines, never words: docs/features/recipe-notes.md, "A recipe marked not free".
const isShownOn = (text: string, { ingredients, steps }: Recipe): boolean =>
  isMostlyOn(text, ingredients) &&
  isMostlyOn(
    text,
    steps.map(({ text: step }) => step),
  );

export interface PageRecipe {
  recipe: Recipe;
  name: string | null;
  author: string | null;
}

export interface PageRecipeRead {
  found: PageRecipe | null;
  hiddenRecipe: HiddenRecipe | null;
}

interface Candidate extends PageRecipe {
  isHidden: boolean;
}

const theOneRecipe = (usable: Candidate[]): Candidate | null => {
  const [first] = usable;
  return first === undefined || usable.some(({ name }) => name !== first.name) ? null : first;
};

const hiddenRecipeOf = (chosen: Candidate | null, isAnyWithheld: boolean): HiddenRecipe | null => {
  if (chosen?.isHidden === true) {
    return "shown";
  }
  return isAnyWithheld ? "withheld" : null;
};

// Several is a round-up, read as an article: docs/features/recipe-notes.md, "What counts as a recipe page".
const recipesIn = (nodes: JsonObject[]): JsonObject[] =>
  nodes
    .flatMap((node) => [node, ...(isObject(node.mainEntity) ? [node.mainEntity] : [])])
    .filter((node) => typesOf(node).includes("Recipe"));

export const pageRecipe = (document: Document): PageRecipeRead => {
  const linked = recipesIn(linkedData(document));
  const declared = linked.length > 0 ? linked : recipesIn(microdata(document));
  if (declared.length === 0) {
    const recipe = markupRecipe(document);
    return { found: recipe === null ? null : { recipe, name: null, author: null }, hiddenRecipe: null };
  }
  const candidates = declared.flatMap((node): Candidate[] => {
    const recipe = recipeFrom(document, node);
    return recipe === null
      ? []
      : [{ recipe, name: textNameOf(document, node.name), author: textNameOf(document, node.author), isHidden: isHidden(node) }];
  });
  const text = candidates.some(({ isHidden }) => isHidden) ? pageText(document) : "";
  const usable = candidates.filter(({ isHidden, recipe }) => !isHidden || isShownOn(text, recipe));
  const chosen = theOneRecipe(usable);
  return {
    found: chosen === null ? null : { recipe: chosen.recipe, name: chosen.name, author: chosen.author },
    hiddenRecipe: hiddenRecipeOf(chosen, usable.length < candidates.length),
  };
};
