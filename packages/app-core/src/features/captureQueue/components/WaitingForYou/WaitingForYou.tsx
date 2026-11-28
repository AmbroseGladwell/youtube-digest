import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MOST_WAITING_PER_FEED, type PlaylistPace, type QueuedCapture, type VideoId } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { useLibraryAccountId } from "../../../../stores/LibraryAccountContext.js";
import { useFeedChecksQuery } from "../../../feeds/queries/feedChecksQuery.js";
import { useFollowedFeedsQuery } from "../../../feeds/queries/followedFeedsQuery.js";
import { ENTRY_KIND_LABEL } from "../../../feeds/util/feedKindCopy.js";
import { entryLength } from "../../../feeds/util/feedEntryLine.js";
import { PACE_LABEL } from "../../../playlists/util/paceCopy.js";
import { readWaitingForYou, writeWaitingForYou } from "../../waitingForYouStorage.js";
import { queuedKindOf } from "../../util/queuedKindOf.js";
import { feedsCheckedLine, waitingSources, type WaitingSource } from "../../util/waitingSources.js";
import styles from "./WaitingForYou.module.scss";
import { waitingForYouTestIds } from "./WaitingForYouTestIds.js";

const SHOWN = 3;
const FOLDED_FROM = 3;
const SHORT_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const KIND_OF_QUEUED = { video: "video", episode: "episode", article: "article" } as const;

export interface WaitingForYouProps {
  forYou: QueuedCapture[];
  paceOf: (originId: string) => PlaylistPace;
  stacked: boolean;
  canMakeNow: boolean;
  // Null outside choosing.
  chosen: ReadonlySet<VideoId> | null;
  chooseControl: ReactNode;
  onToggle: (videoId: VideoId) => void;
  onChooseAll: (videoIds: VideoId[], chosen: boolean) => void;
  onMakeNow: (capture: QueuedCapture, source: WaitingSource) => void;
  onRemove: (capture: QueuedCapture) => void;
}

const count = (n: number) => n.toLocaleString("en-GB");

const entryLine = (capture: QueuedCapture): string =>
  [
    ENTRY_KIND_LABEL[KIND_OF_QUEUED[queuedKindOf(capture)]],
    capture.addedAt === null ? null : SHORT_DATE.format(new Date(capture.addedAt)),
    capture.source?.kind === "podcast" && capture.source.durationMs !== null ? entryLength(capture.source.durationMs / 1000) : null,
    "Waiting for you",
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");

// A missing or broken image shows the kind's icon on a tile, never a broken image.
const SourceArt = ({ source }: { source: WaitingSource }) => {
  const [broken, setBroken] = useState(false);
  const shape = `${styles.art} ${source.round ? styles.round : ""}`;
  return source.imageUrl === null || broken ? (
    <span className={shape} aria-hidden="true">
      <StrokeIcon name={source.icon} size={15} />
    </span>
  ) : (
    <img className={shape} src={source.imageUrl} alt="" onError={() => setBroken(true)} />
  );
};

interface EntryProps {
  capture: QueuedCapture;
  source: WaitingSource;
  stacked: boolean;
  canMakeNow: boolean;
  chosen: ReadonlySet<VideoId> | null;
  onToggle: (videoId: VideoId) => void;
  onMakeNow: (capture: QueuedCapture, source: WaitingSource) => void;
  onRemove: (capture: QueuedCapture) => void;
}

const Entry = ({ capture, source, stacked, canMakeNow, chosen, onToggle, onMakeNow, onRemove }: EntryProps) => {
  const title = capture.title === "" ? capture.url : capture.title;
  const isChosen = chosen?.has(capture.videoId) === true;
  return (
    <li
      className={`${styles.entry} ${stacked ? styles.entryStacked : ""} ${isChosen ? styles.on : ""}`}
      data-testid={waitingForYouTestIds.entry}
    >
      {chosen !== null && (
        <input
          type="checkbox"
          className={styles.check}
          checked={isChosen}
          onChange={() => onToggle(capture.videoId)}
          aria-label={`Choose “${title}”`}
          data-testid={waitingForYouTestIds.choice}
        />
      )}
      {capture.thumbnailUrl === null ? (
        <span className={styles.thumb} aria-hidden="true">
          <StrokeIcon name={source.icon} size={15} />
        </span>
      ) : (
        <img className={styles.thumb} src={capture.thumbnailUrl} alt="" loading="lazy" />
      )}
      <span className={styles.text}>
        <b data-testid={waitingForYouTestIds.entryTitle}>{title}</b>
        <span data-testid={waitingForYouTestIds.entryLine}>{entryLine(capture)}</span>
      </span>
      {chosen === null && (
        <>
          {canMakeNow && (
            <button
              type="button"
              className={styles.makeNow}
              onClick={() => onMakeNow(capture, source)}
              aria-label={`Make now: ${title}`}
              data-testid={waitingForYouTestIds.makeNow}
            >
              <StrokeIcon name="zap" size={12} />
              Make now
            </button>
          )}
          <button
            type="button"
            className={styles.remove}
            onClick={() => onRemove(capture)}
            aria-label={`Remove ${title}`}
            data-testid={waitingForYouTestIds.remove}
          >
            <StrokeIcon name="close" size={13} />
          </button>
        </>
      )}
    </li>
  );
};

// Design 219e–219g: one heading per source, folding, new since the reader last looked, then earlier.
export const WaitingForYou = ({
  forYou,
  paceOf,
  stacked,
  canMakeNow,
  chosen,
  chooseControl,
  onToggle,
  onChooseAll,
  onMakeNow,
  onRemove,
}: WaitingForYouProps) => {
  const accountId = useLibraryAccountId();
  const followed = useFollowedFeedsQuery();
  const checks = useFeedChecksQuery();
  const [memory, setMemory] = useState(() => readWaitingForYou(accountId));
  const [shownAll, setShownAll] = useState<ReadonlySet<string>>(new Set());
  const now = useRef(new Date()).current;
  const feeds = useMemo(() => new Map((followed.data ?? []).map((feed) => [feed.id, feed])), [followed.data]);
  const sources = waitingSources(forYou, { feeds, checks: checks.data ?? new Map(), lastLooked: memory.lastLooked, paceOf });
  const checkedLine = feedsCheckedLine([...(checks.data ?? new Map()).values()], now);
  const shownIds = sources.map(({ id }) => id).join(" ");

  useEffect(
    () => () => {
      const looked = new Date().toISOString();
      const current = readWaitingForYou(accountId);
      const lastLooked = { ...current.lastLooked };
      for (const id of shownIds === "" ? [] : shownIds.split(" ")) {
        lastLooked[id] = looked;
      }
      writeWaitingForYou(accountId, { ...current, lastLooked });
    },
    [accountId, shownIds],
  );

  const isOpen = (source: WaitingSource) => memory.open[source.id] ?? sources.length < FOLDED_FROM;
  const setOpen = (source: WaitingSource, open: boolean) => {
    const next = { ...memory, open: { ...memory.open, [source.id]: open } };
    setMemory(next);
    writeWaitingForYou(accountId, next);
  };

  const entries = (source: WaitingSource, list: QueuedCapture[]) =>
    list.map((capture) => (
      <Entry
        key={capture.videoId}
        capture={capture}
        source={source}
        stacked={stacked}
        canMakeNow={canMakeNow}
        chosen={chosen}
        onToggle={onToggle}
        onMakeNow={onMakeNow}
        onRemove={onRemove}
      />
    ));

  return (
    <div className={styles.root} data-testid={waitingForYouTestIds.root}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <h2 className={styles.label} data-testid={waitingForYouTestIds.label}>
            Waiting for you <small>· {count(forYou.length)}</small>
          </h2>
          <p>Made only when you choose them. They use none of your allowance until then.</p>
          {checkedLine !== null && (
            <span className={styles.checked} data-testid={waitingForYouTestIds.checked}>
              <StrokeIcon name="clock" size={13} />
              {checkedLine}
            </span>
          )}
        </div>
        {chooseControl}
      </div>
      {sources.map((source) => {
        const open = isOpen(source);
        const all = shownAll.has(source.id);
        const fresh = all ? source.fresh : source.fresh.slice(0, SHOWN);
        const earlier = all ? source.earlier : source.earlier.slice(0, Math.max(0, SHOWN - fresh.length));
        const more = source.captures.length - fresh.length - earlier.length;
        const allChosen = chosen !== null && source.captures.every((capture) => chosen.has(capture.videoId));
        const name = [
          source.kind,
          source.title,
          `${count(source.captures.length)} waiting`,
          source.fresh.length > 0 ? `${count(source.fresh.length)} new` : null,
          source.gone ? "gone" : null,
        ]
          .filter((part): part is string => part !== null)
          .join(", ");
        return (
          <section
            key={source.id}
            className={`${styles.source} ${open ? styles.open : ""}`}
            aria-label={`${source.kind}, ${source.title}`}
            data-testid={waitingForYouTestIds.source}
          >
            <div className={styles.sourceHead}>
              <button
                type="button"
                className={styles.fold}
                aria-expanded={open}
                aria-label={name}
                onClick={() => setOpen(source, !open)}
                data-testid={waitingForYouTestIds.sourceHeading}
              >
                <span className={styles.chevron} aria-hidden="true">
                  <StrokeIcon name="chevronDown" size={13} />
                </span>
                <SourceArt source={source} />
                <span className={styles.sourceText}>
                  <b>{source.title}</b>
                  {source.gone ? (
                    <small className={styles.gone} data-testid={waitingForYouTestIds.sourceMeta}>
                      <StrokeIcon name="alertCircle" size={13} />
                      {source.kind} · gone: the site removed its feed. These can still be made.
                    </small>
                  ) : (
                    <small data-testid={waitingForYouTestIds.sourceMeta}>
                      {source.kind} · {PACE_LABEL[source.pace]} · {count(source.captures.length)} waiting
                      {source.fresh.length > 0 && (
                        <span className={styles.newChip} data-testid={waitingForYouTestIds.newChip}>
                          {count(source.fresh.length)} new
                        </span>
                      )}
                    </small>
                  )}
                </span>
              </button>
              {chosen !== null && (
                <button
                  type="button"
                  className={styles.chooseAll}
                  onClick={() =>
                    onChooseAll(
                      source.captures.map(({ videoId }) => videoId),
                      !allChosen,
                    )
                  }
                  aria-label={
                    allChosen ? `Clear choices from ${source.title}` : `Choose all ${count(source.captures.length)} from ${source.title}`
                  }
                  data-testid={waitingForYouTestIds.chooseAll}
                >
                  {allChosen ? "Clear" : `Choose all ${count(source.captures.length)}`}
                </button>
              )}
            </div>
            {open && (
              <div className={styles.body}>
                {source.dropped > 0 && (
                  <p className={styles.cap} data-testid={waitingForYouTestIds.cap}>
                    <StrokeIcon name="clock" size={13} />
                    Keeps its newest {MOST_WAITING_PER_FEED}. {count(source.dropped)} older {source.dropped === 1 ? "one" : "ones"} dropped
                    off.
                  </p>
                )}
                {fresh.length > 0 && (
                  <>
                    <h3 className={styles.rule} data-testid={waitingForYouTestIds.newSince}>
                      New since you last looked
                    </h3>
                    <ul className={styles.list}>{entries(source, fresh)}</ul>
                  </>
                )}
                {earlier.length > 0 && (
                  <>
                    {fresh.length > 0 && (
                      <h3 className={styles.rule} data-testid={waitingForYouTestIds.earlier}>
                        Earlier
                      </h3>
                    )}
                    <ul className={styles.list}>{entries(source, earlier)}</ul>
                  </>
                )}
                {more > 0 && (
                  <button
                    type="button"
                    className={styles.more}
                    onClick={() => setShownAll((current) => new Set([...current, source.id]))}
                    aria-label={`Show ${count(more)} more from ${source.title}`}
                    data-testid={waitingForYouTestIds.more}
                  >
                    Show {count(more)} more
                    <StrokeIcon name="chevronDown" size={13} />
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};
