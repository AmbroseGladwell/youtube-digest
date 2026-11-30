import { wordsCameFrom, type WrittenFromNote } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import styles from "./WordsCameFromLine.module.scss";
import { wordsCameFromLineTestIds } from "./WordsCameFromLineTestIds.js";

// Design 434c: styled as the key line, straight after the meta line.
export const WordsCameFromLine = ({ note }: { note: WrittenFromNote }) => {
  const line = wordsCameFrom(note);
  return line === null ? null : (
    <p className={styles.root} data-testid={wordsCameFromLineTestIds.root}>
      <span className={styles.icon} aria-hidden="true">
        <StrokeIcon name="textOnly" size={15} />
      </span>
      <span>{line}</span>
    </p>
  );
};
