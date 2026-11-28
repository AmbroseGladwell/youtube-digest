import type { ReactNode } from "react";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import styles from "./FeedMessage.module.scss";
import { feedMessageTestIds } from "./FeedMessageTestIds.js";

export interface FeedMessageProps {
  heading: string;
  detail: string;
  warning: boolean;
  titleId: string;
  actions: ReactNode;
}

// Designs 219c-2 to 219c-7, in a polite live region; a gone feed is a warning.
export const FeedMessage = ({ heading, detail, warning, titleId, actions }: FeedMessageProps) => (
  <div className={styles.root} role={warning ? "alert" : "status"} data-testid={feedMessageTestIds.root}>
    <div className={`${styles.heading} ${warning ? styles.warning : ""}`}>
      <StrokeIcon name="alertCircle" size={15} />
      <span id={titleId} tabIndex={-1} data-testid={feedMessageTestIds.heading}>
        {heading}
      </span>
    </div>
    <p className={styles.detail}>{detail}</p>
    <div className={styles.actions}>{actions}</div>
  </div>
);

export interface FeedMessageActionProps {
  primary: boolean;
  onClick: () => void;
  testId: string;
  children: ReactNode;
}

export const FeedMessageAction = ({ primary, onClick, testId, children }: FeedMessageActionProps) => (
  <button type="button" className={primary ? styles.primary : styles.secondary} onClick={onClick} data-testid={testId}>
    {children}
  </button>
);
