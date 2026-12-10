import styles from "./ChatStepMark.module.scss";

export type ChatStepState = "on" | "todo" | "done";

export interface ChatStepMarkProps {
  state: ChatStepState;
  // False where the tick is already there, so it isn't drawn again.
  drawn?: boolean;
}

// The mark as a step's loader, then its tick (design 354v, 315e).
export const ChatStepMark = ({ state, drawn = true }: ChatStepMarkProps) => (
  <svg className={`${styles.mark} ${styles[state]} ${drawn ? "" : styles.still}`} viewBox="0 0 30 30" fill="none" aria-hidden="true">
    {state === "done" ? (
      <>
        <circle className={styles.fill} cx="15" cy="13" r="8" />
        <path className={styles.tick} d="M10.5 13.5l3 3 6-6.5" />
      </>
    ) : (
      <>
        <g className={styles.arc}>
          <circle cx="15" cy="13" r="8" strokeDasharray="36 50" />
        </g>
        <rect className={styles.bar} x="8" y="25" width="14" height="2.5" rx="1.25" />
      </>
    )}
  </svg>
);
