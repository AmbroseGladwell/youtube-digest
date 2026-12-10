import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { ChatAnswerSources } from "@overview/domain";
import { BottomSheet } from "../../../../components/shared/BottomSheet/BottomSheet.js";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { useDismissOnOutside } from "../../../../util/useDismissOnOutside.js";
import { useMenuRoom } from "../../useMenuRoom.js";
import { ANSWERS_FROM_ORDER, type AnswersFromWords } from "../../util/answersFromWords.js";
import { AnswersFromIcon } from "../AnswersFromIcon/AnswersFromIcon.js";
import styles from "./AnswersFromChooser.module.scss";
import { answersFromChooserTestIds } from "./AnswersFromChooserTestIds.js";

export const ANSWERS_FROM_HEADING = "Answers come from";
const MENU_HEIGHT = 300;

export interface AnswersFromChooserProps {
  mode: ChatAnswerSources;
  words: AnswersFromWords;
  // Phone and the extension panel: no label or chevron (design 315c-5).
  iconOnly: boolean;
  // Phone: the menu is a bottom sheet (design 315c-2).
  asSheet: boolean;
  onChoose: (mode: ChatAnswerSources) => void;
}

// Design 315a–315d.
export const AnswersFromChooser = ({ mode, words, iconOnly, asSheet, onChoose }: AnswersFromChooserProps) => {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const linesId = useId();
  const button = useRef<HTMLButtonElement | null>(null);
  const menu = useRef<HTMLDivElement | null>(null);
  const items = useRef<(HTMLElement | null)[]>([]);
  const web = mode !== "source";
  const fullName = `${ANSWERS_FROM_HEADING}: ${words.modes[mode].name}`;

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) {
      button.current?.focus();
    }
  };

  useDismissOnOutside(open && !asSheet, () => setOpen(false), menu, button);
  const room = useMenuRoom(open && !asSheet, button, MENU_HEIGHT);

  useEffect(() => {
    if (open) {
      items.current[ANSWERS_FROM_ORDER.indexOf(mode)]?.focus({ preventScroll: true });
    }
  }, [open, mode]);

  const choose = (next: ChatAnswerSources) => {
    if (next !== mode) {
      onChoose(next);
      setSaid(`${ANSWERS_FROM_HEADING}: ${words.modes[next].name}`);
    }
    close(true);
  };

  const toggle = () => {
    if (open) {
      close(false);
    } else {
      setOpen(true);
    }
  };

  const buttonKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" && !open) {
      event.preventDefault();
      setOpen(true);
    }
  };

  const menuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = items.current.indexOf(document.activeElement as HTMLElement);
    const last = ANSWERS_FROM_ORDER.length - 1;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === "Tab" && !asSheet) {
      setOpen(false);
      return;
    }
    const target = { ArrowDown: current >= last ? 0 : current + 1, ArrowUp: current <= 0 ? last : current - 1, Home: 0, End: last }[
      event.key
    ];
    if (target !== undefined) {
      event.preventDefault();
      items.current[target]?.focus();
    }
  };

  const itemKey = (event: KeyboardEvent<HTMLElement>, option: ChatAnswerSources) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(option);
    }
  };

  const body = (
    <div
      className={`${styles.menu} ${asSheet ? styles.sheet : ""} ${!asSheet && room.below ? styles.below : ""}`}
      style={asSheet ? undefined : room.style}
      ref={menu}
      role="menu"
      aria-label={ANSWERS_FROM_HEADING}
      onKeyDown={menuKey}
      data-testid={answersFromChooserTestIds.menu}
    >
      {!asSheet && (
        <p className={styles.heading} aria-hidden="true">
          {ANSWERS_FROM_HEADING}
        </p>
      )}
      {ANSWERS_FROM_ORDER.map((option, index) => {
        const chosen = option === mode;
        const lineId = `${linesId}-${option}`;
        return (
          <div
            key={option}
            role="menuitemradio"
            aria-checked={chosen}
            aria-describedby={lineId}
            tabIndex={chosen ? 0 : -1}
            ref={(element) => {
              items.current[index] = element;
            }}
            className={`${styles.item} ${chosen ? styles.chosen : ""}`}
            onClick={() => choose(option)}
            onKeyDown={(event) => itemKey(event, option)}
            data-testid={answersFromChooserTestIds.option(option)}
          >
            <AnswersFromIcon mode={option} scopeIcon={words.scopeIcon} />
            <span className={styles.name}>{words.modes[option].name}</span>
            {chosen && (
              <span className={styles.tick}>
                <StrokeIcon name="check" size={15} />
              </span>
            )}
            <small className={styles.line} id={lineId}>
              {words.modes[option].line}
            </small>
          </div>
        );
      })}
      <p className={styles.foot}>{words.foot}</p>
    </div>
  );

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`${styles.button} ${web ? styles.on : ""} ${iconOnly ? styles.iconOnly : ""} ${open ? styles.open : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={fullName}
        title={iconOnly ? undefined : fullName}
        onClick={toggle}
        onKeyDown={buttonKey}
        data-testid={answersFromChooserTestIds.button}
        data-mode={mode}
      >
        {web ? (
          <AnswersFromIcon mode={mode} scopeIcon={words.scopeIcon} size={iconOnly ? 16 : 15} />
        ) : (
          <StrokeIcon name="globe" size={15} />
        )}
        {web && !iconOnly && (
          <>
            <span className={styles.short}>{words.short[mode]}</span>
            <span className={styles.chevron}>
              <StrokeIcon name="chevronDown" size={12} />
            </span>
          </>
        )}
      </button>
      <span className={styles.srOnly} aria-live="polite" data-testid={answersFromChooserTestIds.announcement}>
        {said}
      </span>
      {asSheet
        ? createPortal(
            <BottomSheet open={open} title={ANSWERS_FROM_HEADING} onClose={() => close(true)} testId={answersFromChooserTestIds.sheet}>
              {body}
            </BottomSheet>,
            document.body,
          )
        : open && body}
    </>
  );
};
