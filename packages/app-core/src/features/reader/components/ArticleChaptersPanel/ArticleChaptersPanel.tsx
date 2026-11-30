import { articlePlaceUrl, articleReadMinutes, sourceName, type ArticleDetails, type Source } from "@overview/domain";
import { StrokeIcon } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { citedPartProps, useCitedOverviewPart } from "../../../chats/CitedOverviewPartContext.js";
import type { ShowOnPage } from "../../useShowOnPage.js";
import styles from "./ArticleChaptersPanel.module.scss";
import { articleChaptersPanelTestIds } from "./ArticleChaptersPanelTestIds.js";

export interface ArticleChaptersPanelProps {
  source: Source;
  article: ArticleDetails;
  onPage: ShowOnPage | null;
}

const chapterNumber = (index: number) => String(index + 1).padStart(2, "0");

export const ArticleChaptersPanel = ({ source, article, onPage }: ArticleChaptersPanelProps) => {
  const worthReading = new Set(article.readAnyway?.chapterIndexes ?? []);
  const cited = useCitedOverviewPart();
  const page = source.kind === "web" ? source : null;
  return (
    <div className={styles.root} data-testid={articleChaptersPanelTestIds.root}>
      <p className={styles.count} {...citedPartProps(cited, "chapter", "section")} data-testid={articleChaptersPanelTestIds.count}>
        {article.chapters.length} {article.chapters.length === 1 ? "chapter" : "chapters"}
      </p>
      {onPage === null && page !== null && (
        <p className={styles.note}>
          Each chapter opens the article on {sourceName(page)} in a new tab, at that place. Some sites don’t allow jumping, and if the
          article has been edited you may land at the top.
        </p>
      )}
      {article.chapters.map((chapter, index) => {
        const status = onPage?.statusOf(chapter.place) ?? null;
        return (
          <div
            key={chapter.title}
            className={styles.row}
            {...citedPartProps(cited, "chapter", index)}
            data-testid={articleChaptersPanelTestIds.row}
          >
            <div className={styles.meta}>
              <span>
                {chapterNumber(index)} · {articleReadMinutes(chapter.wordCount)} min read
                {worthReading.has(index) ? " · Worth reading" : ""}
              </span>
              {page !== null && onPage === null && (
                <a
                  className={styles.open}
                  href={articlePlaceUrl(page.url, chapter.place)}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Open the article at ${chapter.title}, in a new tab`}
                  data-testid={articleChaptersPanelTestIds.open}
                >
                  Open the article here
                  <StrokeIcon name="openOut" size={13} />
                </a>
              )}
              {page !== null && onPage !== null && status !== "missing" && (
                <button
                  type="button"
                  className={styles.show}
                  onClick={() => onPage.show(chapter.place)}
                  data-testid={articleChaptersPanelTestIds.show}
                >
                  {status === "shown" ? "Shown on the page" : "Show on the page"}
                </button>
              )}
            </div>
            <h3 className={styles.title}>{chapter.title}</h3>
            <p className={styles.summary}>{chapter.summary}</p>
            {status === "missing" && (
              <p className={styles.missing} data-testid={articleChaptersPanelTestIds.missing}>
                Couldn’t find this place on the page. The article may have changed since the overview was made.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};
