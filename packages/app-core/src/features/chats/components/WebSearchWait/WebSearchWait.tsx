import { useEffect, useId, useState } from "react";
import type { WebCitation } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { domainOf, pageTitleOf } from "../../util/webProgress.js";
import { ChatStepMark } from "../ChatStepMark/ChatStepMark.js";
import styles from "./WebSearchWait.module.scss";
import { webSearchWaitTestIds } from "./WebSearchWaitTestIds.js";

export const SLOW_WEB_MS = 25_000;
// A search returns about 30 pages (measured 9 Dec 2026); the list shows the first few.
export const PAGES_LISTED = 6;
const SEARCHING = "Searching the web";

export interface WebSearchWaitProps {
  pages: readonly WebCitation[];
  // How many were read, where only the first few were kept (a settled answer).
  read?: number | undefined;
  // Folded once the answer starts (design 315e-3).
  answering: boolean;
  onOpened?: (() => void) | undefined;
}

const pagesWord = (count: number) => `${count} ${count === 1 ? "page" : "pages"}`;

interface PageListProps {
  pages: readonly WebCitation[];
  read: number;
  id?: string;
}

const PageList = ({ pages, read, id }: PageListProps) => {
  const more = read - Math.min(pages.length, PAGES_LISTED);
  return (
    <ul className={styles.pages} id={id} aria-label="Pages being read" data-testid={webSearchWaitTestIds.pages}>
      {pages.slice(0, PAGES_LISTED).map((page, index) => {
        const title = pageTitleOf(page);
        return (
          <li key={page.url} style={{ animationDelay: `${index * 80}ms` }} data-testid={webSearchWaitTestIds.page}>
            <StrokeIcon name="globe" size={12} />
            <b>{domainOf(page.url)}</b>
            {title !== null && <i>· {title}</i>}
          </li>
        );
      })}
      {more > 0 && <li className={styles.more}>and {more} more</li>}
    </ul>
  );
};

// Design 315e: OV-354's progress list, for the web.
export const WebSearchWait = ({ pages, read = pages.length, answering, onOpened }: WebSearchWaitProps) => {
  const [slow, setSlow] = useState(false);
  const [open, setOpen] = useState(false);
  const listId = useId();

  useEffect(() => {
    if (answering) {
      return;
    }
    const timer = setTimeout(() => setSlow(true), SLOW_WEB_MS);
    return () => clearTimeout(timer);
  }, [answering]);

  if (answering) {
    if (read === 0) {
      return null;
    }
    return (
      <div className={styles.folded} data-testid={webSearchWaitTestIds.root}>
        <button
          type="button"
          className={styles.readLine}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => {
            if (!open) {
              onOpened?.();
            }
            setOpen(!open);
          }}
          data-testid={webSearchWaitTestIds.read}
        >
          <ChatStepMark state="done" drawn={false} />
          Read {pagesWord(read)} from the web
          <span className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}>
            <StrokeIcon name="chevronDown" size={14} />
          </span>
        </button>
        {open && <PageList pages={pages} read={read} id={listId} />}
      </div>
    );
  }

  const reading = pages.length > 0;
  return (
    <div className={styles.root} data-testid={webSearchWaitTestIds.root}>
      <p className={styles.live} role="status">
        {reading ? `Reading ${pagesWord(pages.length)}` : SEARCHING}
      </p>
      <p className={`${styles.step} ${reading ? "" : styles.stepOn}`} aria-hidden="true" data-testid={webSearchWaitTestIds.step}>
        <ChatStepMark state={reading ? "done" : "on"} />
        <span>
          {reading ? `Found ${pagesWord(pages.length)}` : SEARCHING}
          {!reading && <small> · About 15 seconds</small>}
        </span>
      </p>
      <p className={`${styles.step} ${reading ? styles.stepOn : ""}`} aria-hidden="true" data-testid={webSearchWaitTestIds.step}>
        <ChatStepMark state={reading ? "on" : "todo"} />
        <span>
          {reading ? `Reading ${pagesWord(pages.length)}` : "Reading the pages"}
          {reading && <small> · Then the answer</small>}
        </span>
      </p>
      {reading && <PageList pages={pages} read={read} />}
      {slow && (
        <p className={styles.slow} data-testid={webSearchWaitTestIds.slow}>
          Still reading, some pages are slow to load
        </p>
      )}
    </div>
  );
};
