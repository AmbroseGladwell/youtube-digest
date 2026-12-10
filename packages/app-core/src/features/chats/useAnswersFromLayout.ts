import { useClientSurface } from "../../app/SurfaceContext.js";
import { useIsPhone } from "../../util/useIsPhone.js";

// Design 315c: icon only on a phone and in the extension's panel; a bottom sheet on a phone, the menu in the panel.
export const useAnswersFromLayout = (compact = false) => {
  const isPhone = useIsPhone();
  const extension = useClientSurface() === "extension";
  return { iconOnly: compact || isPhone || extension, asSheet: isPhone && !extension };
};
