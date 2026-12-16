import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import styles from "./RecipeCookButton.module.scss";
import { recipeCookButtonTestIds } from "./RecipeCookButtonTestIds.js";

export interface RecipeCookButtonProps {
  placeStep: number | null;
  wide?: boolean | undefined;
  onStart: () => void;
  onCarryOn: () => void;
}

export const RecipeCookButton = ({ placeStep, wide = false, onStart, onCarryOn }: RecipeCookButtonProps) => {
  return (
    <button
      type="button"
      className={`${styles.button} ${wide ? styles.wide : ""}`}
      onClick={placeStep === null ? onStart : onCarryOn}
      data-testid={recipeCookButtonTestIds.root}
    >
      <StrokeIcon name="chefHat" size={16} />
      {placeStep === null ? "Cook step by step" : `Carry on from step ${placeStep + 1}`}
    </button>
  );
};
