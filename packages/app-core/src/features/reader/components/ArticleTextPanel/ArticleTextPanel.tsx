import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { sourceName, type ArticleTextParagraph, type ArticleTextSection, type StoredArticleText, type WebSource } from "@overview/domain";
import { useOverviewPageAnalytics } from "../../../analytics/OverviewAnalyticsContext.js";
import { useTypingSettled } from "../../../analytics/useTypingSettled.js";
import { blockParts } from "../../../transcripts/util/blockParts.js";
import { TextSearchBar } from "../TextSearchBar/TextSearchBar.js";
import { scrollToRestingLine } from "../TranscriptPanel/scrollToRestingLine.js";
import { useTranscriptSearch, type TranscriptSearch } from "../TranscriptPanel/useTranscriptSearch.js";
import styles from "./ArticleTextPanel.module.scss";
import { articleTextPanelTestIds } from "./ArticleTextPanelTestIds.js";
import { paragraphRuns, type ParagraphRun } from "./paragraphRuns.js";

const COPIED_MS = 2000;

export interface ArticleOpenAt {
  paragraph: number;
  followed: number;
}

export interface ArticleTextPanelProps {
  source: WebSource;
  text: StoredArticleText;
  openAt?: ArticleOpenAt | null;
}

const canCopy = (): boolean => typeof navigator.clipboard?.writeText === "function";

const plainTextOf = (source: WebSource, text: StoredArticleText): string =>
  [
    [source.title, sourceName(source), source.url].join("\n"),
    ...text.sections.flatMap((section) => [
      ...(section.heading === null ? [] : [section.heading]),
      ...section.paragraphs.map((paragraph) => paragraph.text),
    ]),
  ].join("\n\n");

// The reader's own copy of the page (OV-432): docs/features/article-text.md.
export const ArticleTextPanel = ({ source, text, openAt = null }: ArticleTextPanelProps) => {
  const paragraphs = useMemo(() => text.sections.flatMap((section) => section.paragraphs), [text]);
  const search = useTranscriptSearch(paragraphs);
  const [head, setHead] = useState<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);
  const analytics = useOverviewPageAnalytics();

  useTypingSettled(search.query, () => analytics.articleText.searched({ matches: search.matches.length }));

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = () => {
    analytics.articleText.copied();
    void navigator.clipboard.writeText(plainTextOf(source, text)).then(() => setCopied(true));
  };

  return (
    <div className={styles.root} data-testid={articleTextPanelTestIds.root}>
      <div className={styles.head} ref={setHead} data-sticky-fade="" data-testid={articleTextPanelTestIds.head}>
        <div className={styles.headingRow}>
          <p className={styles.label}>Your copy of the article</p>
          {canCopy() && (
            <button type="button" className={styles.tool} onClick={copy} data-testid={articleTextPanelTestIds.copyButton}>
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
        <TextSearchBar
          search={search}
          onQueryChange={search.setQuery}
          label="Search the article"
          events={analytics.articleText}
          testIds={articleTextPanelTestIds}
        />
      </div>
      <ArticleBody sections={text.sections} search={search} head={head} openAt={openAt} />
    </div>
  );
};

interface ArticleBodyProps {
  sections: ArticleTextSection[];
  search: TranscriptSearch;
  head: HTMLElement | null;
  openAt: ArticleOpenAt | null;
}

const ArticleBody = ({ sections, search, head, openAt }: ArticleBodyProps) => {
  const [currentMatch, setCurrentMatch] = useState<HTMLElement | null>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (currentMatch !== null && head !== null) {
      scrollToRestingLine(currentMatch, head);
    }
  }, [currentMatch, head]);

  useEffect(() => {
    if (target !== null && head !== null) {
      scrollToRestingLine(target, head);
    }
  }, [target, head, openAt?.followed]);

  const marked: ParagraphMark = { target: openAt?.paragraph ?? null, setTarget };

  const textOf = (paragraph: ArticleTextParagraph): ReactNode =>
    blockParts(paragraph.text, search.matchesInBlock(paragraph.number)).map((part, index) => {
      if (part.match === null) {
        return <Fragment key={index}>{part.text}</Fragment>;
      }
      const current = part.match === search.currentIndex;
      return (
        <mark
          key={index}
          className={`${styles.match} ${current ? styles.matchCurrent : ""}`}
          ref={current ? setCurrentMatch : undefined}
          data-current={current}
          data-testid={articleTextPanelTestIds.match}
        >
          {part.text}
        </mark>
      );
    });

  return (
    <div className={styles.body}>
      {sections.map((section, index) => (
        <section key={`${index}-${section.paragraphs[0]!.number}`} className={styles.section}>
          {section.heading !== null && <SectionHeading section={section} />}
          {paragraphRuns(section.paragraphs).map((run) => (
            <Run key={run.paragraphs[0]!.number} run={run} textOf={textOf} marked={marked} />
          ))}
        </section>
      ))}
    </div>
  );
};

const SectionHeading = ({ section }: { section: ArticleTextSection }) => {
  const Heading = (section.level ?? 2) <= 2 ? "h3" : "h4";
  return (
    <Heading className={styles.heading} data-testid={articleTextPanelTestIds.heading}>
      {section.heading}
    </Heading>
  );
};

interface ParagraphMark {
  target: number | null;
  setTarget: (element: HTMLElement | null) => void;
}

interface RunProps {
  run: ParagraphRun;
  textOf: (paragraph: ArticleTextParagraph) => ReactNode;
  marked: ParagraphMark;
}

// The paragraph a chat answer cited is marked and brought into view (OV-432).
const markOf = ({ target, setTarget }: ParagraphMark, paragraph: ArticleTextParagraph) =>
  paragraph.number === target ? { ref: setTarget, "data-target": "" } : {};

const Run = ({ run, textOf, marked }: RunProps) => {
  const testId = articleTextPanelTestIds.paragraph;
  if (run.kind === "listItem" || run.kind === "numberedItem") {
    const List = run.kind === "listItem" ? "ul" : "ol";
    return (
      <List className={styles.list}>
        {run.paragraphs.map((paragraph) => (
          <li key={paragraph.number} data-paragraph={paragraph.number} data-testid={testId} {...markOf(marked, paragraph)}>
            {textOf(paragraph)}
          </li>
        ))}
      </List>
    );
  }
  return run.paragraphs.map((paragraph) => {
    const shared = { "data-paragraph": paragraph.number, "data-testid": testId, ...markOf(marked, paragraph) };
    if (run.kind === "quote") {
      return (
        <blockquote key={paragraph.number} className={styles.quote} {...shared}>
          {textOf(paragraph)}
        </blockquote>
      );
    }
    if (run.kind === "code") {
      return (
        <pre key={paragraph.number} className={styles.code} {...shared}>
          <code>{textOf(paragraph)}</code>
        </pre>
      );
    }
    return (
      <p key={paragraph.number} className={run.kind === "paragraph" ? styles.paragraph : styles.aside} {...shared}>
        {textOf(paragraph)}
      </p>
    );
  });
};
