import { looksLikeRecipePart, recipePartNamed, type Recipe, type RecipePart, type RecipeStep } from "@overview/domain";
import { isPageFurniture } from "./isPageFurniture.js";
import { labelledRecipeFacts } from "./labelledRecipeFacts.js";

interface Section {
  part: RecipePart;
  heading: Element;
  items: RecipeStep[];
}

const NUMBERED_STEP = /^step \d+$/i;
const SHOW_ELEMENTS = 1;

const tidied = (text: string | null): string => (text ?? "").replace(/\s+/g, " ").trim();

const levelOf = (element: Element): number | null => {
  const level = /^H([1-6])$/.exec(element.tagName)?.[1];
  return level === undefined ? null : Number(level);
};

const isLink = (heading: Element): boolean => {
  const linked = [...heading.querySelectorAll("a")].map(({ textContent }) => tidied(textContent)).join(" ");
  return linked !== "" && linked === tidied(heading.textContent);
};

const partNamed = (heading: Element): RecipePart | null =>
  isLink(heading) || isPageFurniture(heading) ? null : recipePartNamed(tidied(heading.textContent));

const isList = (element: Element): boolean => element.tagName === "UL" || element.tagName === "OL";

const containerOf = (heading: Element): Element => {
  const headingText = tidied(heading.textContent);
  let container = heading.parentElement!;
  while (tidied(container.textContent) === headingText && container.parentElement !== null) {
    container = container.parentElement;
  }
  return container;
};

const sectionUnder = (document: Document, heading: Element, part: RecipePart): Section => {
  const level = levelOf(heading)!;
  const walker = document.createTreeWalker(containerOf(heading), SHOW_ELEMENTS);
  walker.currentNode = heading;
  const listed: RecipeStep[] = [];
  const written: RecipeStep[] = [];
  let group: string | null = null;
  for (let node = walker.nextNode() as Element | null; node !== null; node = walker.nextNode() as Element | null) {
    if (heading.contains(node)) {
      continue;
    }
    if (isPageFurniture(node)) {
      break;
    }
    const nodeLevel = levelOf(node);
    if (nodeLevel !== null) {
      if (nodeLevel <= level || partNamed(node) !== null) {
        break;
      }
      const name = tidied(node.textContent);
      group = part === "method" && name !== "" && !NUMBERED_STEP.test(name) ? name : null;
      continue;
    }
    const text = tidied(node.textContent);
    if (text === "") {
      continue;
    }
    if (node.tagName === "LI" && ![...node.children].some(isList)) {
      listed.push({ text, group });
    }
    if (node.tagName === "P" && node.closest("li") === null) {
      written.push({ text, group });
    }
  }
  return { part, heading, items: listed.length > 0 || part === "ingredients" ? listed : written };
};

const holdsTogether = ({ part, items }: Section): boolean =>
  looksLikeRecipePart(
    part,
    items.map(({ text }) => text),
  );

const sameItems = (a: Section, b: Section): boolean => JSON.stringify(a.items) === JSON.stringify(b.items);

const theOnly = (sections: Section[]): Section | null => {
  const [first] = sections;
  return first !== undefined && sections.every((section) => sameItems(section, first)) ? first : null;
};

// docs/features/recipe-notes.md, "Read from the page itself".
export const markupRecipe = (document: Document): Recipe | null => {
  if (document.body === null) {
    return null;
  }
  const sections = [...document.body.querySelectorAll("h1, h2, h3, h4, h5, h6")]
    .flatMap((heading) => {
      const part = partNamed(heading);
      return part === null ? [] : [sectionUnder(document, heading, part)];
    })
    .filter(holdsTogether);
  const ingredients = theOnly(sections.filter(({ part }) => part === "ingredients"));
  const method = theOnly(sections.filter(({ part }) => part === "method"));
  if (ingredients === null || method === null) {
    return null;
  }
  if (sections.indexOf(method) < sections.indexOf(ingredients)) {
    return null;
  }
  return {
    ingredients: ingredients.items.map(({ text }) => text),
    steps: method.items,
    ...labelledRecipeFacts(document.body, method.heading),
  };
};
