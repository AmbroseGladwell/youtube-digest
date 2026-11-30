import { useId, useRef, type KeyboardEvent } from "react";
import { ClearFieldButton } from "../../../../components/shared/ClearFieldButton/ClearFieldButton.js";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import type { TranscriptSearch } from "../TranscriptPanel/useTranscriptSearch.js";
import styles from "./TextSearchBar.module.scss";

export interface TextSearchBarTestIds {
  searchInput: string;
  clearSearchButton: string;
  matchCount: string;
  previousMatchButton: string;
  nextMatchButton: string;
}

export interface TextSearchBarEvents {
  searchCleared: () => void;
  matchStepped: (properties: { direction: "previous" | "next" }) => void;
}

export interface TextSearchBarProps {
  search: TranscriptSearch;
  onQueryChange: (query: string) => void;
  label: string;
  events: TextSearchBarEvents;
  testIds: TextSearchBarTestIds;
}

// Why its own clear button: docs/features/stone-theme.md, "Transcript search".
export const TextSearchBar = ({ search, onQueryChange, label, events, testIds }: TextSearchBarProps) => {
  const searching = search.query.trim() !== "";
  const found = search.matches.length;
  const input = useRef<HTMLInputElement | null>(null);
  const searchId = useId();

  const clear = () => {
    events.searchCleared();
    onQueryChange("");
    input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && found > 0) {
      event.preventDefault();
      events.matchStepped({ direction: event.shiftKey ? "previous" : "next" });
      search.step(event.shiftKey ? -1 : 1);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (search.query === "") {
        input.current?.blur();
        return;
      }
      events.searchCleared();
      onQueryChange("");
    }
  };

  return (
    <div className={`${styles.search} ${search.query !== "" ? styles.searchFilled : ""}`}>
      <span className={styles.searchIcon} aria-hidden="true">
        <StrokeIcon name="search" size={16} />
      </span>
      <input
        ref={input}
        id={searchId}
        name="transcript-search"
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        className={styles.searchInput}
        placeholder="Search words or phrases"
        aria-label={label}
        value={search.query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={onKeyDown}
        data-testid={testIds.searchInput}
      />
      {search.query !== "" && <ClearFieldButton label="Clear search" onClick={clear} testId={testIds.clearSearchButton} />}
      {searching && (
        <span className={styles.searchResult}>
          <span
            className={`${styles.matchCount} ${found === 0 ? styles.matchCountEmpty : ""}`}
            role="status"
            data-testid={testIds.matchCount}
          >
            {found === 0 ? "No matches" : `${search.currentIndex + 1}/${found}`}
          </span>
          <span className={styles.searchGap} aria-hidden="true" />
          {/* Why disabled rather than gone, and wrapping: docs/features/stone-theme.md, "Transcript search". */}
          <button
            type="button"
            className={styles.stepMatch}
            onClick={() => {
              events.matchStepped({ direction: "previous" });
              search.step(-1);
            }}
            disabled={found === 0}
            aria-label="Previous match"
            data-testid={testIds.previousMatchButton}
          >
            <StrokeIcon name="chevronUp" size={16} />
          </button>
          <button
            type="button"
            className={styles.stepMatch}
            onClick={() => {
              events.matchStepped({ direction: "next" });
              search.step(1);
            }}
            disabled={found === 0}
            aria-label="Next match"
            data-testid={testIds.nextMatchButton}
          >
            <StrokeIcon name="chevronDown" size={16} />
          </button>
        </span>
      )}
    </div>
  );
};
