import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { MAX_CHAT_QUESTION_LENGTH } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import styles from "./ChatField.module.scss";
import { chatFieldTestIds } from "./ChatFieldTestIds.js";

export interface ChatFieldProps {
  ref?: Ref<HTMLTextAreaElement> | undefined;
  value: string;
  placeholder: string;
  answering: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  onAt?: (() => void) | undefined;
  onPickerKey?: ((event: KeyboardEvent<HTMLTextAreaElement>) => boolean) | undefined;
  combobox?: { expanded: boolean; controls: string; activeDescendant: string | undefined } | undefined;
  large?: boolean | undefined;
  // Where answers come from, after "@" (OV-315, design 315a).
  chooser?: ReactNode;
}

export const ChatField = ({
  value,
  placeholder,
  answering,
  onChange,
  onSend,
  onStop,
  onAt,
  onPickerKey,
  combobox,
  large = false,
  chooser,
  ref,
}: ChatFieldProps) => {
  const id = useId();
  const ready = value.trim() !== "" && !answering;
  const input = useRef<HTMLTextAreaElement | null>(null);
  const [stacked, setStacked] = useState(false);

  // Design 315a-3: once the question runs past a line, it takes the field's width and the tools sit under it.
  useLayoutEffect(() => {
    const element = input.current;
    if (chooser === undefined || value === "" || element === null) {
      setStacked(false);
      return;
    }
    const style = getComputedStyle(element);
    const oneLine = parseFloat(style.lineHeight) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    if (element.scrollHeight > oneLine * 1.5) {
      setStacked(true);
    }
  }, [value, chooser]);

  const setInput = (element: HTMLTextAreaElement | null) => {
    input.current = element;
    if (typeof ref === "function") {
      ref(element);
    } else if (ref !== null && ref !== undefined) {
      ref.current = element;
    }
  };

  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (onPickerKey?.(event)) {
      return;
    }
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    if (ready) {
      onSend();
    }
  };

  return (
    <div className={`${styles.root} ${large ? styles.large : ""} ${stacked ? styles.stacked : ""}`}>
      <label className={styles.label} htmlFor={id}>
        {placeholder}
      </label>
      {onAt === undefined ? null : (
        <button
          type="button"
          className={styles.at}
          aria-label="Add an overview or project"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onAt}
          data-testid={chatFieldTestIds.at}
        >
          <StrokeIcon name="at" size={15} />
        </button>
      )}
      {chooser}
      <textarea
        ref={setInput}
        id={id}
        name="chat-question"
        enterKeyHint="send"
        autoComplete="off"
        rows={1}
        className={styles.input}
        value={value}
        placeholder={placeholder}
        maxLength={MAX_CHAT_QUESTION_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={keyDown}
        {...(combobox === undefined
          ? {}
          : {
              role: "combobox",
              "aria-autocomplete": "list" as const,
              "aria-expanded": combobox.expanded,
              "aria-controls": combobox.controls,
              "aria-activedescendant": combobox.activeDescendant,
            })}
        data-testid={chatFieldTestIds.input}
      />
      {answering ? (
        <button type="button" className={styles.stop} onClick={onStop} data-testid={chatFieldTestIds.stop}>
          <span className={styles.stopMark} aria-hidden="true" />
          Stop
        </button>
      ) : (
        <button
          type="button"
          className={`${styles.send} ${ready ? styles.sendReady : ""}`}
          aria-label="Send"
          aria-disabled={!ready}
          onClick={() => ready && onSend()}
          data-testid={chatFieldTestIds.send}
        >
          <StrokeIcon name="arrowUp" size={18} />
        </button>
      )}
    </div>
  );
};
