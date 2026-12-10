import type { WebCitation } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { domainOf, pageTitleOf } from "../../util/webProgress.js";
import styles from "./ChatWebCitation.module.scss";
import { chatWebCitationTestIds } from "./ChatWebCitationTestIds.js";

export const webCitationLabel = (citation: WebCitation): string => {
  const title = pageTitleOf(citation);
  return `${domainOf(citation.url)}, web source${title === null ? "" : `: ${title}`}. Opens in a new tab`;
};

export interface ChatWebCitationProps {
  citation: WebCitation;
  // In the Sources menu: a row with the full title over its domain (design 315f-2).
  row?: boolean;
  onFollowed?: (() => void) | undefined;
}

// Design 315f (.wch) and 315f-2 (.wsrc2). No favicon: a third-party request per page (owner, 9 Dec 2026).
export const ChatWebCitation = ({ citation, row = false, onFollowed }: ChatWebCitationProps) => {
  const domain = domainOf(citation.url);
  const title = pageTitleOf(citation);
  return (
    <a
      className={row ? styles.row : styles.chip}
      href={citation.url}
      target="_blank"
      rel="noopener"
      aria-label={webCitationLabel(citation)}
      onClick={onFollowed}
      data-testid={chatWebCitationTestIds.root}
    >
      <StrokeIcon name="globe" size={row ? 15 : 13} />
      {row ? (
        <>
          <span className={styles.rowTitle}>{title ?? domain}</span>
          <small className={styles.rowDomain}>{domain}</small>
        </>
      ) : (
        <>
          <span className={styles.domain}>{domain}</span>
          {title !== null && <span className={styles.title}>· {title}</span>}
        </>
      )}
      <span className={styles.open}>
        <StrokeIcon name="openOut" size={row ? 12 : 11} />
      </span>
    </a>
  );
};
