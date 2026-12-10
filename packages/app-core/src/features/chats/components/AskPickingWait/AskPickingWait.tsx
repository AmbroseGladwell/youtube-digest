import { useEffect, useId, useState } from "react";
import { Routes } from "../../../../app/Routes.js";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import type { PickedOverview } from "../../useAskOver.js";
import { ChatSourceChip } from "../ChatSourceChip/ChatSourceChip.js";
import { ChatStepMark } from "../ChatStepMark/ChatStepMark.js";
import styles from "./AskPickingWait.module.scss";
import { askPickingWaitTestIds } from "./AskPickingWaitTestIds.js";

export const SLOW_PICKING_MS = 10_000;

export interface OverviewImage {
  url: string | null;
  wide: boolean;
}

export interface AskPickingWaitProps {
  phase: "choosing" | "reading" | "read";
  picked: readonly PickedOverview[];
  looked?: number;
  imageOf: (overviewId: string) => OverviewImage;
  holds: (overviewId: string) => boolean;
  onOpened: () => void;
  onFollow: () => void;
}

const overviews = (count: number) => `${count} ${count === 1 ? "overview" : "overviews"}`;

const readingStep = (reading: boolean, picked: number, looked: number | undefined): string => {
  if (!reading) {
    return "Reading the overviews";
  }
  if (looked === undefined) {
    return `Reading ${overviews(picked)}`;
  }
  return picked === 0 ? `Looking across ${overviews(looked)}` : `Looking across ${overviews(looked)}, reading ${picked} in full`;
};

export const AskPickingWait = ({ phase, picked, looked, imageOf, holds, onOpened, onFollow }: AskPickingWaitProps) => {
  const [slow, setSlow] = useState(false);
  const [open, setOpen] = useState(false);
  const chipsId = useId();

  useEffect(() => {
    setSlow(false);
    if (phase !== "choosing") {
      return;
    }
    const timer = setTimeout(() => setSlow(true), SLOW_PICKING_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === "read") {
    return (
      <div className={styles.folded} data-testid={askPickingWaitTestIds.root}>
        <button
          type="button"
          className={styles.readLine}
          aria-expanded={open}
          aria-controls={chipsId}
          onClick={() => {
            if (!open) {
              onOpened();
            }
            setOpen(!open);
          }}
          data-testid={askPickingWaitTestIds.read}
        >
          <ChatStepMark state="done" drawn={false} />
          Read {overviews(picked.length)}
          <span className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}>
            <StrokeIcon name="chevronDown" size={14} />
          </span>
        </button>
        {open && (
          <div className={styles.chips} id={chipsId} data-testid={askPickingWaitTestIds.readChips}>
            {picked.map((overview) => {
              const image = imageOf(overview.overviewId);
              const held = holds(overview.overviewId);
              return (
                <ChatSourceChip
                  key={overview.overviewId}
                  title={overview.title}
                  label={overview.title}
                  imageUrl={image.url}
                  wide={image.wide}
                  deleted={!held}
                  deletedDetail="an overview you deleted"
                  {...(held ? { to: Routes.overview(overview.overviewId), onFollow } : {})}
                />
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const reading = phase === "reading";
  return (
    <div className={styles.root} data-testid={askPickingWaitTestIds.root}>
      <p className={`${styles.step} ${reading ? styles.stepDone : styles.stepOn}`} data-testid={askPickingWaitTestIds.step}>
        <ChatStepMark state={reading ? "done" : "on"} />
        {reading ? (
          "Chosen"
        ) : (
          <span>
            Choosing which overviews to read<small> · A few seconds</small>
          </span>
        )}
      </p>
      {!reading && slow && (
        <p className={styles.slow} data-testid={askPickingWaitTestIds.slow}>
          Still choosing, slow connection
        </p>
      )}
      <p className={`${styles.step} ${reading ? styles.stepOn : styles.stepTodo}`} data-testid={askPickingWaitTestIds.step}>
        <ChatStepMark state={reading ? "on" : "todo"} />
        <span>
          {readingStep(reading, picked.length, looked)}
          {reading && <small> · Then the answer</small>}
        </span>
      </p>
      {reading && (
        <ul className={styles.titles}>
          {picked.map((overview, index) => {
            const image = imageOf(overview.overviewId);
            return (
              <li key={overview.overviewId} style={{ animationDelay: `${index * 80}ms` }} data-testid={askPickingWaitTestIds.title}>
                {image.url === null ? (
                  <span className={`${styles.thumb} ${image.wide ? styles.thumbWide : ""}`} aria-hidden="true" />
                ) : (
                  <img className={`${styles.thumb} ${image.wide ? styles.thumbWide : ""}`} src={image.url} alt="" loading="lazy" />
                )}
                <span className={styles.titleText}>{overview.title}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
