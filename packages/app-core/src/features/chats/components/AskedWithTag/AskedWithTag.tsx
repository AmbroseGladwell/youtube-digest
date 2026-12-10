import type { ChatAnswerSources } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import type { AnswersFromWords } from "../../util/answersFromWords.js";
import styles from "./AskedWithTag.module.scss";
import { askedWithTagTestIds } from "./AskedWithTagTestIds.js";

export interface AskedWithTagProps {
  mode: ChatAnswerSources | undefined;
  words: AnswersFromWords;
}

// Design 315e onward: a question asked with the web says so above its bubble; "only" shows nothing.
export const AskedWithTag = ({ mode, words }: AskedWithTagProps) => {
  if (mode === undefined || mode === "source") {
    return null;
  }
  return (
    <li className={styles.tag} data-testid={askedWithTagTestIds.root}>
      <StrokeIcon name="globe" size={12} />
      <span aria-hidden="true">{words.short[mode]}</span>
      <span className={styles.srOnly}>Asked with: {words.modes[mode].name}</span>
    </li>
  );
};
