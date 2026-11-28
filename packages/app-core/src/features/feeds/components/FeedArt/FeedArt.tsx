import { useState } from "react";
import type { FeedKind } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { FEED_KIND_ICON } from "../../util/feedKindCopy.js";
import styles from "./FeedArt.module.scss";

export interface FeedArtProps {
  kind: FeedKind;
  imageUrl: string | null;
  size: "head" | "entry";
}

// A channel's artwork is round (219a); a missing or broken image shows the kind's icon on a tile.
export const FeedArt = ({ kind, imageUrl, size }: FeedArtProps) => {
  const [broken, setBroken] = useState(false);
  const shape = `${styles.art} ${size === "head" ? styles.head : styles.entry} ${kind === "youTubeChannel" && size === "head" ? styles.round : ""}`;
  if (imageUrl === null || broken) {
    return (
      <span className={`${shape} ${styles.tile}`} aria-hidden="true">
        <StrokeIcon name={FEED_KIND_ICON[kind]} size={size === "head" ? 20 : 15} />
      </span>
    );
  }
  return <img className={shape} src={imageUrl} alt="" loading="lazy" onError={() => setBroken(true)} />;
};
