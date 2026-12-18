export type RecipePart = "ingredients" | "method";

const INGREDIENTS_HEADING = /^(the )?(ingredients?|what you('ll| will)? need|you('ll| will)? need)$/;
const METHOD_HEADING = /^(the )?(method|instructions|directions|steps|preparation|how to make it)$/;

// docs/features/recipe-notes.md, "Read from the page itself".
export const recipePartNamed = (heading: string): RecipePart | null => {
  const name = heading.replace(/\s+/g, " ").trim().toLowerCase().replace(/[:.]$/, "");
  if (INGREDIENTS_HEADING.test(name)) {
    return "ingredients";
  }
  if (METHOD_HEADING.test(name)) {
    return "method";
  }
  return null;
};
