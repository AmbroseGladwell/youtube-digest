import { useMediaQuery } from "../../../../util/useMediaQuery.js";

export const RECIPE_TABS_QUERY = "(max-width: 47.9375rem), (max-height: 34rem)";

// Design 447a and 447i: phones either way round, short screens and the panel; tablet and desktop keep the stack.
export const useRecipeTabs = (isPanel: boolean): boolean => {
  const small = useMediaQuery(RECIPE_TABS_QUERY);
  return isPanel || small;
};
