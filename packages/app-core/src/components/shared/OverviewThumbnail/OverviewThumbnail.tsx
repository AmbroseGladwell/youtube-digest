import { useState } from "react";
import { isWrittenPost, sourceImage, sourceName, type Source, type VideoSource } from "@overview/domain";
import { useOverviewImageMorph } from "../../../util/useOverviewImageMorph.js";
import { StrokeIcon } from "../StrokeIcon/StrokeIcon.js";
import styles from "./OverviewThumbnail.module.scss";
import { overviewThumbnailTestIds } from "./OverviewThumbnailTestIds.js";
import { PageLink } from "../PageLink/PageLink.js";

export interface OverviewThumbnailProps {
  video: VideoSource | Source;
  className?: string | undefined;
  to?: string | undefined;
  state?: unknown;
  onOpen?: (() => void) | undefined;
  // Only a library row's thumbnail becomes a note's head; naming more could reuse the name at once.
  carriesIntoHead?: boolean | undefined;
  badge?: string | null | undefined;
  onImageFailed?: (() => void) | undefined;
}

const MATTED = new Set(["podcast", "tiktok", "instagram", "facebook"]);
const PORTRAIT = new Set(["tiktok", "instagram", "facebook"]);

const pictureClass = (video: VideoSource | Source, kind: string, to: string | undefined, className: string | undefined) => {
  if (kind === "podcast") {
    return styles.art;
  }
  if ("kind" in video && isWrittenPost(video)) {
    return styles.square;
  }
  if (PORTRAIT.has(kind)) {
    return styles.portrait;
  }
  return to ? styles.linkedImage : `${styles.thumbnail} ${className ?? ""}`;
};

// Any falsy URL counts as none: a record saved before thumbnailUrl existed has no key, not null.
export const OverviewThumbnail = ({
  video,
  className,
  to,
  state,
  onOpen,
  carriesIntoHead = false,
  badge = null,
  onImageFailed,
}: OverviewThumbnailProps) => {
  const [failed, setFailed] = useState(false);
  const morph = useOverviewImageMorph<HTMLAnchorElement>(to ?? "", carriesIntoHead);

  const kind = "kind" in video ? video.kind : "youtube";
  const corner =
    badge === null ? null : (
      <span className={styles.badge} data-length-badge="" data-testid={overviewThumbnailTestIds.badge}>
        {badge}
      </span>
    );
  const imageUrl = "kind" in video ? sourceImage(video) : video.thumbnailUrl;

  const textPost = "kind" in video && isWrittenPost(video) && video.media === "text";
  if ("kind" in video && video.kind !== "youtube" && (!imageUrl || failed || textPost)) {
    const tile = textPost ? (
      <span className={styles.quoteTile} data-testid={overviewThumbnailTestIds.quoteTile}>
        “
      </span>
    ) : (
      <span className={styles.nameTile} data-testid={overviewThumbnailTestIds.nameTile}>
        {sourceName(video)}
      </span>
    );
    return to ? (
      <PageLink
        className={`${styles.thumbnail} ${styles.link} ${styles.tileHost} ${className ?? ""}`}
        to={to}
        state={state}
        aria-hidden="true"
        tabIndex={-1}
        onClick={onOpen}
        data-testid={overviewThumbnailTestIds.link}
      >
        {tile}
        {corner}
      </PageLink>
    ) : (
      <span className={`${styles.thumbnail} ${styles.tileHost} ${className ?? ""}`}>{tile}</span>
    );
  }

  if (!imageUrl || failed) {
    return null;
  }

  const picture = (
    <img
      className={pictureClass(video, kind, to, className)}
      src={imageUrl!}
      alt=""
      loading="lazy"
      onError={() => {
        setFailed(true);
        onImageFailed?.();
      }}
      data-testid={overviewThumbnailTestIds.image}
    />
  );
  const images = "kind" in video && isWrittenPost(video) ? (video.imageCount ?? null) : null;
  const framed =
    images === null ? (
      picture
    ) : (
      <span className={styles.squareHost}>
        {picture}
        <span className={styles.imageCount} data-testid={overviewThumbnailTestIds.imageCount}>
          <StrokeIcon name="image" size={11} />
          {images}
        </span>
      </span>
    );
  // A show's square art, a TikTok's portrait cover and a post's square image are matted in the same 16:9 slot (106l, 130j, 434a).
  const image = MATTED.has(kind) ? (
    <span className={to ? styles.matte : `${styles.thumbnail} ${styles.matte} ${className ?? ""}`}>{framed}</span>
  ) : (
    picture
  );

  if (!to) {
    return image;
  }

  // Out of the tab order and accessibility tree: the title beside it is the same link.
  return (
    <PageLink
      ref={morph}
      className={`${styles.thumbnail} ${styles.link} ${className ?? ""}`}
      to={to}
      state={state}
      aria-hidden="true"
      tabIndex={-1}
      onClick={onOpen}
      data-testid={overviewThumbnailTestIds.link}
    >
      {image}
      {corner}
    </PageLink>
  );
};
