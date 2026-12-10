import { Fragment, useRef, useState, type ReactNode } from "react";
import {
  articlePlaceUrl,
  formatTimestamp,
  holdsCodeBlock,
  type ArticlePlace,
  BACKING_RELATION,
  type ChatAnswerSection,
  type ChatAnswerSections,
  type ChatCitation,
  type ChatSourceKind,
  type OtherOverviewCitation,
  type Overview,
  type SpokenAnswerPlace,
  type StoredArticleText,
  type TimeRange,
  type VideoSource,
  isParagraphCitation,
  isWebCitation,
  type WebCitation,
} from "@overview/domain";
import { StrokeIcon, type StrokeIconName } from "../../../../components/shared/StrokeIcon/StrokeIcon.js";
import { ChatCitationPill } from "../ChatCitationPill/ChatCitationPill.js";
import { ChatChipRow } from "../ChatChipRow/ChatChipRow.js";
import { ChatAnswerText } from "../ChatAnswerText/ChatAnswerText.js";
import { ChatMarkedText } from "../ChatMarkedText/ChatMarkedText.js";
import {
  ChatOtherOverviewCitation,
  otherOverviewCitationPlace,
  type ChatOtherOverviewCitationProps,
} from "../ChatOtherOverviewCitation/ChatOtherOverviewCitation.js";
import { ChatOverviewCitation, type ChatOverviewCitationProps } from "../ChatOverviewCitation/ChatOverviewCitation.js";
import { ChatParagraphCitation } from "../ChatParagraphCitation/ChatParagraphCitation.js";
import { ChatWebCitation } from "../ChatWebCitation/ChatWebCitation.js";
import type { ShowOnPage } from "../../../reader/useShowOnPage.js";
import { useDismissOnOutside } from "../../../../util/useDismissOnOutside.js";
import { SpokenSentenceProvider, useBlockReading, type ReadingAnswer } from "../../readAloud/SpokenSentenceContext.js";
import { ChatSentence } from "../ChatSentence/ChatSentence.js";
import { useTallerThanView } from "../../readAloud/useTallerThanView.js";
import { chatWords } from "../../util/chatWords.js";
import { byOrigin, byRelation, citationKey, type SourceOrigin } from "../../util/chatSourceGroups.js";
import { overviewCitationViews } from "../../util/overviewCitationView.js";
import styles from "./ChatAnswer.module.scss";
import { chatAnswerTestIds } from "./ChatAnswerTestIds.js";

export interface ConversationSummary {
  date: string;
  firstQuestion: string;
}

export interface OverviewImage {
  url: string | null;
  wide: boolean;
}

export interface ChatAnswerProps {
  text: string;
  inSource: boolean;
  citations: readonly ChatCitation[];
  about: ChatSourceKind;
  arrived?: boolean;
  page: ChatPage | null;
  video: VideoSource | null;
  overview: Overview;
  onCitationFollowed: (range: TimeRange) => void;
  onOverviewPartFollowed: ChatOverviewCitationProps["onFollowed"];
  onOpenTranscriptAt: (positionMs: number) => void;
  conversationOf: (chatId: string) => ConversationSummary | null;
  onConversationFollowed: (chatId: string, message: number) => void;
  holdsOverview: (overviewId: string) => boolean;
  onOtherOverviewFollowed: ChatOtherOverviewCitationProps["onFollowed"];
  articleText?: StoredArticleText | null | undefined;
  onOpenArticleAt?: ((paragraph: number) => void) | null | undefined;
  sections?: ChatAnswerSections | undefined;
  imageOf?: ((overviewId: string) => OverviewImage) | undefined;
  onSourcesOpened?: ((count: number) => void) | undefined;
  actions?: ((sources: ReactNode) => ReactNode) | undefined;
  reading?: ReadingAnswer | null | undefined;
  top?: ReactNode;
  // Asked with the web, but the search failed, so it came from the source alone (design 315j-2).
  webUnavailable?: boolean | undefined;
  onAskAgain?: (() => void) | undefined;
  onWebFollowed?: (() => void) | undefined;
}

export interface ChatChip {
  chip: ReactNode;
  label: string;
}

export const otherOverviewChipLabel = (citation: OtherOverviewCitation): string => {
  const place = otherOverviewCitationPlace(citation);
  return place === undefined ? citation.title : `${citation.title} · ${place}`;
};

export interface ChatPage {
  url: string;
  onPage: ShowOnPage | null;
}

const conversationsOf = (citations: readonly ChatCitation[]) =>
  citations
    .flatMap((citation) => ("chatId" in citation ? [citation] : []))
    .filter((citation, index, all) => all.findIndex((each) => each.chatId === citation.chatId) === index);

const otherOverviewsOf = (citations: readonly ChatCitation[]) =>
  citations.flatMap((citation) => ("overviewId" in citation ? [citation] : []));

const paragraphsOf = (citations: readonly ChatCitation[]): number[] =>
  citations.flatMap((citation) => (isParagraphCitation(citation) ? [citation.paragraph] : [])).sort((a, b) => a - b);

const stretchesOf = (citations: readonly ChatCitation[]): TimeRange[] =>
  citations.flatMap((citation) => ("startMs" in citation ? [citation] : [])).sort((a, b) => a.startMs - b.startMs);

export const ChatAnswer = ({
  text,
  inSource,
  citations,
  about,
  arrived = false,
  page,
  video,
  overview,
  onCitationFollowed,
  onOverviewPartFollowed,
  onOpenTranscriptAt,
  conversationOf,
  onConversationFollowed,
  holdsOverview,
  onOtherOverviewFollowed,
  articleText = null,
  onOpenArticleAt = null,
  sections,
  imageOf,
  onSourcesOpened,
  actions,
  reading = null,
  top,
  webUnavailable = false,
  onAskAgain,
  onWebFollowed,
}: ChatAnswerProps) => {
  const root = useRef<HTMLDivElement | null>(null);
  const taller = useTallerThanView(root);
  const stretches = video === null ? [] : stretchesOf(citations);
  const parts = overviewCitationViews(overview, citations);
  const others = otherOverviewsOf(citations);
  const words = chatWords(about, articleText !== null);
  const notCovered = !inSource && !citations.some((citation) => "part" in citation || isWebCitation(citation)) && others.length === 0;
  const origins: SourceOriginLabels = {
    source: `From the ${words.noun}`,
    sourceIcon: about === "video" || about === "episode" ? "play" : "file",
    overviews: "Your overviews",
    notFrom: words.notCovered,
  };

  const chipsOf = (cited: readonly ChatCitation[]): ChatChip[] => {
    const own = overviewCitationViews(overview, cited).map((view, index) => ({
      label: view.kind === "gone" ? view.section : view.label,
      chip: (
        <Fragment key={`${view.part}-${index}`}>
          <ChatOverviewCitation view={view} onFollowed={onOverviewPartFollowed} />
          {page !== null && view.kind === "item" && view.place !== undefined && <ShowOnPageLink page={page} place={view.place} />}
        </Fragment>
      ),
    }));
    const times =
      video === null
        ? []
        : stretchesOf(cited).map((range) => ({
            label: formatTimestamp(range.startMs),
            chip: (
              <ChatCitationPill
                key={`${range.startMs}-${range.endMs}`}
                range={range}
                video={video}
                onFollowed={onCitationFollowed}
                onOpenTranscriptAt={onOpenTranscriptAt}
              />
            ),
          }));
    const paragraphs = paragraphsOf(cited).map((paragraph) => ({
      label: "From the page's text",
      chip: <ChatParagraphCitation key={`paragraph-${paragraph}`} paragraph={paragraph} text={articleText} onFollowed={onOpenArticleAt} />,
    }));
    const elsewhere = otherOverviewsOf(cited).map((citation, index) => {
      const image = imageOf?.(citation.overviewId);
      return {
        label: otherOverviewChipLabel(citation),
        chip: (
          <ChatOtherOverviewCitation
            key={`${citation.overviewId}-${index}`}
            citation={citation}
            held={holdsOverview(citation.overviewId)}
            imageUrl={image?.url}
            wide={image?.wide}
            onFollowed={onOtherOverviewFollowed}
          />
        ),
      };
    });
    const web = cited.filter(isWebCitation).map((citation) => ({
      label: citation.url,
      chip: <ChatWebCitation key={citation.url} citation={citation} onFollowed={onWebFollowed} />,
    }));
    return [...own, ...times, ...paragraphs, ...elsewhere, ...web];
  };

  const listed = citations
    .filter((citation) => !("chatId" in citation))
    .filter((citation, index, all) => all.findIndex((each) => citationKey(each) === citationKey(citation)) === index);
  const sourcesMenu =
    sections === undefined || listed.length === 0 ? null : (
      <ChatSourcesMenu count={listed.length} onOpened={onSourcesOpened}>
        <WebSourcesSplit
          sourceLabel={origins.source}
          chips={chipsOf(listed.filter((citation) => !isWebCitation(citation))).map((each) => each.chip)}
          web={listed.filter(isWebCitation)}
          onWebFollowed={onWebFollowed}
        />
      </ChatSourcesMenu>
    );
  return (
    <SpokenSentenceProvider value={reading}>
      <div className={`${styles.root} ${arrived ? styles.arrived : ""}`} ref={root} data-testid={chatAnswerTestIds.root}>
        {taller && top !== undefined && <div className={styles.top}>{top}</div>}
        {webUnavailable && <WebUnavailableNote from={`the ${words.noun}`} onAskAgain={onAskAgain} />}
        {notCovered && (
          <p className={styles.notInSourceLabel} data-testid={chatAnswerTestIds.notInSource}>
            <StrokeIcon name="lightbulb" size={13} />
            {words.notCovered}
          </p>
        )}
        {sections === undefined ? (
          <div className={styles.text} data-testid={chatAnswerTestIds.text}>
            <ChatAnswerText text={text} place={PLAIN} />
          </div>
        ) : (
          <div className={styles.text} data-testid={chatAnswerTestIds.text}>
            <ChatAnswerSectionsView sections={sections} chipsOf={chipsOf} origins={origins} />
          </div>
        )}
        {notCovered && page !== null && page.onPage === null && (
          <a className={styles.onPage} href={page.url} target="_blank" rel="noopener" data-testid={chatAnswerTestIds.readOnPage}>
            Read it on the page
            <StrokeIcon name="openOut" size={13} />
          </a>
        )}
        {conversationsOf(citations).map(({ chatId, message }) => {
          const cited = conversationOf(chatId);
          if (cited === null) {
            return (
              <p key={chatId} className={styles.deletedConversation} data-testid={chatAnswerTestIds.deletedConversation}>
                <StrokeIcon name="chat" size={14} />
                From a conversation you deleted
              </p>
            );
          }
          return (
            <button
              key={chatId}
              type="button"
              className={styles.conversation}
              aria-label={`Open your conversation from ${cited.date}: ${cited.firstQuestion}`}
              onClick={() => onConversationFollowed(chatId, message)}
              data-testid={chatAnswerTestIds.conversation}
            >
              <StrokeIcon name="chat" size={14} />
              <span>
                <span className={styles.conversationFrom}>From your conversation · {cited.date}</span>
                <span className={styles.conversationQuestion}>“{cited.firstQuestion}”</span>
              </span>
            </button>
          );
        })}
        {sections === undefined && parts.length + stretches.length + others.length > 0 && (
          <div className={styles.citations} data-testid={chatAnswerTestIds.citations}>
            {parts.map((view, index) => (
              <Fragment key={`${view.part}-${index}`}>
                <ChatOverviewCitation view={view} onFollowed={onOverviewPartFollowed} />
                {page !== null && view.kind === "item" && view.place !== undefined && <ShowOnPageLink page={page} place={view.place} />}
              </Fragment>
            ))}
            {video !== null &&
              stretches.map((range) => (
                <ChatCitationPill
                  key={`${range.startMs}-${range.endMs}`}
                  range={range}
                  video={video}
                  onFollowed={onCitationFollowed}
                  onOpenTranscriptAt={onOpenTranscriptAt}
                />
              ))}
            {others.map((citation, index) => (
              <ChatOtherOverviewCitation
                key={`${citation.overviewId}-${index}`}
                citation={citation}
                held={holdsOverview(citation.overviewId)}
                onFollowed={onOtherOverviewFollowed}
              />
            ))}
          </div>
        )}
        {actions?.(sourcesMenu)}
      </div>
    </SpokenSentenceProvider>
  );
};

const PLAIN: SpokenAnswerPlace = { part: "text" };
const INTRO: SpokenAnswerPlace = { part: "intro" };
const TAKEAWAY: SpokenAnswerPlace = { part: "takeaway" };

interface SpokenHeadingProps {
  text: string;
  place: SpokenAnswerPlace;
}

const SpokenHeading = ({ text, place }: SpokenHeadingProps) => {
  const reading = useBlockReading(place, 0);
  const heading = reading?.ranges[0];
  if (reading === null || heading === undefined) {
    return <>{text}</>;
  }
  return (
    <ChatSentence index={heading.index} current={heading.index === reading.current} choose={reading.choose}>
      {text}
    </ChatSentence>
  );
};

interface ChatItemTextProps {
  text: string;
  place: SpokenAnswerPlace;
}

const ChatItemText = ({ text, place }: ChatItemTextProps) => {
  const reading = useBlockReading(place, 0);
  if (!holdsCodeBlock(text)) {
    return <ChatMarkedText text={text} reading={reading} />;
  }
  return (
    <div className={styles.itemBlocks} data-testid={chatAnswerTestIds.itemBlocks}>
      <ChatAnswerText text={text} place={place} />
    </div>
  );
};

// What each group of a point's sources is called, by where it came from (design 315g).
export interface SourceOriginLabels {
  source: string;
  sourceIcon: StrokeIconName;
  overviews: string;
  notFrom: string;
}

const originIconOf = (origin: SourceOrigin, origins: SourceOriginLabels | undefined): StrokeIconName => {
  if (origin === "web") {
    return "globe";
  }
  return origin === "overviews" ? "fileText" : (origins?.sourceIcon ?? "play");
};

const sourcesCited = (section: ChatAnswerSection): number =>
  section.sources.length + [...section.numbered, ...section.bullets].reduce((sum, item) => sum + item.sources.length, 0);

export interface ChatAnswerSectionsViewProps {
  sections: Pick<ChatAnswerSections, "intro" | "introSources" | "sections"> & { takeaway?: string };
  chipsOf?: ((cited: readonly ChatCitation[]) => ChatChip[]) | undefined;
  origins?: SourceOriginLabels | undefined;
}

export const ChatAnswerSectionsView = ({ sections, chipsOf, origins }: ChatAnswerSectionsViewProps) => {
  const row = (cited: readonly ChatCitation[]) => {
    const chips = chipsOf?.(cited) ?? [];
    return <ChatChipRow chips={chips.map((each) => each.chip)} labels={chips.map((each) => each.label)} />;
  };
  const originLabel = (origin: SourceOrigin) => (origin === "web" ? "From the web" : (origins?.[origin] ?? BACKING_RELATION));
  const originRows = (cited: readonly ChatCitation[]) =>
    byOrigin(cited).map(([origin, held]) => (
      <div key={origin} className={styles.origin} data-origin={origin} data-testid={chatAnswerTestIds.origin}>
        <p className={styles.originLabel}>
          <StrokeIcon name={originIconOf(origin, origins)} size={12} />
          {originLabel(origin)}
        </p>
        {row(held)}
      </div>
    ));
  const sourceRow = (sources: ChatAnswerSections["introSources"]) =>
    chipsOf === undefined || sources.length === 0 ? null : (
      <div className={styles.sectionSources} data-testid={chatAnswerTestIds.sectionSources}>
        {byRelation(sources).map(([relation, cited]) =>
          origins !== undefined && relation === BACKING_RELATION ? (
            originRows(cited)
          ) : (
            <div key={relation} className={styles.relation}>
              <p className={styles.relationLabel}>{relation}</p>
              {row(cited)}
            </div>
          ),
        )}
      </div>
    );
  const someCited = sections.introSources.length > 0 || sections.sections.some((section) => sourcesCited(section) > 0);
  const notFromRow = (section: ChatAnswerSection) =>
    chipsOf === undefined || origins === undefined || !someCited || sourcesCited(section) > 0 ? null : (
      <p className={styles.notFrom} data-testid={chatAnswerTestIds.notFrom}>
        <StrokeIcon name="lightbulb" size={13} />
        {origins.notFrom}
      </p>
    );
  return (
    <>
      <ChatAnswerText text={sections.intro} place={INTRO} />
      {sourceRow(sections.introSources)}
      {sections.sections.map((section, index) => (
        <section key={index} className={styles.section} data-testid={chatAnswerTestIds.section}>
          <h3 className={styles.sectionHeading}>
            <SpokenHeading text={section.heading} place={{ part: "heading", section: index }} />
          </h3>
          {section.paragraphs.map((paragraph, at) => (
            <ChatAnswerText key={`p-${at}`} text={paragraph} place={{ part: "paragraph", section: index, paragraph: at }} />
          ))}
          {section.numbered.length > 0 && (
            <ol className={styles.list}>
              {section.numbered.map((item, at) => (
                <li key={at}>
                  <ChatItemText text={item.text} place={{ part: "numbered", section: index, item: at }} />
                  {chipsOf !== undefined && item.sources.length > 0 && (
                    <span className={styles.itemChips} data-testid={chatAnswerTestIds.itemSources}>
                      {row(item.sources)}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
          {section.bullets.length > 0 && (
            <ul className={styles.list}>
              {section.bullets.map((item, at) => (
                <li key={at}>
                  <ChatItemText text={item.text} place={{ part: "bullet", section: index, item: at }} />
                  {chipsOf !== undefined && item.sources.length > 0 && (
                    <span className={styles.itemChips} data-testid={chatAnswerTestIds.itemSources}>
                      {row(item.sources)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {sourceRow(section.sources)}
          {notFromRow(section)}
        </section>
      ))}
      {sections.takeaway !== undefined && sections.takeaway !== "" && (
        <section className={styles.section} data-testid={chatAnswerTestIds.takeaway}>
          <h3 className={styles.sectionHeading}>Takeaway</h3>
          <ChatAnswerText text={sections.takeaway} place={TAKEAWAY} />
        </section>
      )}
    </>
  );
};

export interface ChatSourcesMenuProps {
  count: number;
  onOpened?: ((count: number) => void) | undefined;
  children: ReactNode;
}

export const ChatSourcesMenu = ({ count, onOpened, children }: ChatSourcesMenuProps) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const menu = useRef<HTMLDivElement | null>(null);
  useDismissOnOutside(open, () => setOpen(false), menu, root);
  return (
    <div
      className={styles.sourcesHost}
      ref={root}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }}
    >
      <button
        type="button"
        className={styles.sourcesButton}
        aria-expanded={open}
        onClick={() => {
          if (!open) {
            onOpened?.(count);
          }
          setOpen(!open);
        }}
        data-testid={chatAnswerTestIds.sources}
      >
        Sources <span>{count}</span>
      </button>
      {open && (
        <div
          className={styles.sourcesMenu}
          ref={menu}
          role="group"
          aria-label={`Sources, ${count}`}
          data-testid={chatAnswerTestIds.sourcesMenu}
        >
          {children}
        </div>
      )}
    </div>
  );
};

interface ShowOnPageLinkProps {
  page: ChatPage;
  place: ArticlePlace;
}

const ShowOnPageLink = ({ page, place }: ShowOnPageLinkProps) => {
  if (page.onPage !== null) {
    const { onPage } = page;
    if (onPage.statusOf(place) === "missing") {
      return null;
    }
    return (
      <button type="button" className={styles.onPage} onClick={() => onPage.show(place)} data-testid={chatAnswerTestIds.showOnPage}>
        Show on the page
      </button>
    );
  }
  return (
    <a
      className={styles.onPage}
      href={articlePlaceUrl(page.url, place)}
      target="_blank"
      rel="noopener"
      data-testid={chatAnswerTestIds.showOnPage}
    >
      Show on the page
      <StrokeIcon name="openOut" size={13} />
    </a>
  );
};

export interface WebSourcesSplitProps {
  sourceLabel: string;
  chips: readonly ReactNode[];
  web: readonly WebCitation[];
  onWebFollowed?: (() => void) | undefined;
}

// Design 315f-2: the source's own first, then the web's, each under its heading when both are there.
export const WebSourcesSplit = ({ sourceLabel, chips, web, onWebFollowed }: WebSourcesSplitProps) => {
  if (web.length === 0) {
    return <>{chips}</>;
  }
  return (
    <>
      {chips.length > 0 && (
        <>
          <p className={styles.menuHeading}>{sourceLabel}</p>
          {chips}
          <hr className={styles.menuRule} />
        </>
      )}
      <p className={styles.menuHeading}>From the web</p>
      {web.map((citation) => (
        <ChatWebCitation key={citation.url} citation={citation} row onFollowed={onWebFollowed} />
      ))}
    </>
  );
};

export interface WebUnavailableNoteProps {
  // "the video", "your overviews", "this project".
  from: string;
  onAskAgain?: (() => void) | undefined;
}

// Design 315j-2. The chooser isn't changed behind the reader's back.
export const WebUnavailableNote = ({ from, onAskAgain }: WebUnavailableNoteProps) => (
  <p className={styles.webNote} data-testid={chatAnswerTestIds.webUnavailable}>
    <StrokeIcon name="alertCircle" size={14} />
    <span>
      Couldn’t search the web just now, so this answer is from {from} only.{" "}
      {onAskAgain !== undefined && (
        <button type="button" className={styles.askAgain} onClick={onAskAgain} data-testid={chatAnswerTestIds.askAgain}>
          Ask again
        </button>
      )}
    </span>
  </p>
);
