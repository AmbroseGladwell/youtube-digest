import styles from "./PastedLink.module.scss";
import { pastedLinkTestIds } from "./PastedLinkTestIds.js";

export interface PastedLinkProps {
  url: string;
  label?: string;
}

export const PastedLink = ({ url, label = "YouTube link" }: PastedLinkProps) => {
  return (
    <div className={styles.root}>
      <p className={styles.label}>{label}</p>
      <p className={styles.field} data-testid={pastedLinkTestIds.root}>
        {url}
      </p>
    </div>
  );
};
