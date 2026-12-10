import { useId } from "react";
import type { ChatAnswerSources } from "@overview/domain";
import { StrokeIcon, strokeIconPaths, type StrokeIconName } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import styles from "./AnswersFromIcon.module.scss";

export interface AnswersFromIconProps {
  mode: ChatAnswerSources;
  scopeIcon: StrokeIconName;
  size?: number;
}

// Design 315b: "+ web" is the scope's icon, cut away under a small globe at its corner.
export const AnswersFromIcon = ({ mode, scopeIcon, size = 15 }: AnswersFromIconProps) => {
  const maskId = useId();
  if (mode === "web") {
    return <StrokeIcon name="globe" size={size} />;
  }
  if (mode === "source") {
    return <StrokeIcon name={scopeIcon} size={size} />;
  }
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="-4" y="-4" width="32" height="32" fill="#fff" />
          <circle cx="18" cy="18" r="8" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>{strokeIconPaths(scopeIcon)}</g>
      <g transform="translate(11.8 11.8) scale(.52)" strokeWidth={4.2}>
        {strokeIconPaths("globe")}
      </g>
    </svg>
  );
};
