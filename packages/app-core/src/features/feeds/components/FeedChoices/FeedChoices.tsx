import type { FeedKind, FeedOrder, PlaylistPace } from "@overview/domain";
import { PACE_LABEL } from "../../../playlists/util/paceCopy.js";
import { FEED_KIND_NOUN } from "../../util/feedKindCopy.js";
import { FEED_ORDER_LABEL, FEED_ORDER_MEANING, FEED_ORDERS, FEED_PACES, paceMenuLine } from "../../util/feedPaceCopy.js";
import styles from "./FeedChoices.module.scss";
import { feedChoicesTestIds } from "./FeedChoicesTestIds.js";

export interface FeedChoicesProps {
  kind: FeedKind;
  pace: PlaylistPace;
  order: FeedOrder;
  titleId: string;
  onPace: (pace: PlaylistPace) => void;
  onOrder: (order: FeedOrder) => void;
}

// Design 219b: both as radio groups, each choice saying what it does.
export const FeedChoices = ({ kind, pace, order, titleId, onPace, onOrder }: FeedChoicesProps) => (
  <div className={styles.root} data-testid={feedChoicesTestIds.root}>
    <h2 id={titleId} tabIndex={-1} className={styles.title}>
      Pace and order
    </h2>
    <fieldset className={styles.group}>
      <legend className={styles.legend}>Pace</legend>
      {FEED_PACES.map((option) => (
        <label
          key={option}
          className={`${styles.option} ${option === pace ? styles.on : ""}`}
          data-testid={feedChoicesTestIds.pace(option)}
        >
          <input type="radio" className={styles.radio} name="feedPace" checked={option === pace} onChange={() => onPace(option)} />
          <span className={styles.text}>
            <b>
              {PACE_LABEL[option]}
              {option === "whenChosen" ? " · the default" : ""}
            </b>
            <small>{paceMenuLine(option, FEED_KIND_NOUN[kind])}</small>
          </span>
        </label>
      ))}
    </fieldset>
    <fieldset className={styles.group}>
      <legend className={styles.legend}>Order</legend>
      {FEED_ORDERS.map((option) => (
        <label
          key={option}
          className={`${styles.option} ${option === order ? styles.on : ""}`}
          data-testid={feedChoicesTestIds.order(option)}
        >
          <input type="radio" className={styles.radio} name="feedOrder" checked={option === order} onChange={() => onOrder(option)} />
          <span className={styles.text}>
            <b>{FEED_ORDER_LABEL[option]}</b>
            <small>{FEED_ORDER_MEANING[option]}</small>
          </span>
        </label>
      ))}
    </fieldset>
  </div>
);
