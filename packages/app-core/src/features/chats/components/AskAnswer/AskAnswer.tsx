import { useRef, type ReactNode } from "react";
import {
  isWebCitation,
  type ChatAnswerSections,
  type ChatCitation,
  type ChatScopeStats,
  type OtherOverviewCitation,
} from "@overview/domain";
import { askStatsLine } from "../../util/askStatsLine.js";
import { citationKey } from "../../util/chatSourceGroups.js";
import { SpokenSentenceProvider, type ReadingAnswer } from "../../readAloud/SpokenSentenceContext.js";
import { useTallerThanView } from "../../readAloud/useTallerThanView.js";
import {
  ChatAnswerSectionsView,
  ChatSourcesMenu,
  WebSourcesSplit,
  WebUnavailableNote,
  otherOverviewChipLabel,
  type ChatChip,
  type SourceOriginLabels,
} from "../ChatAnswer/ChatAnswer.js";
import { ChatWebCitation } from "../ChatWebCitation/ChatWebCitation.js";
import { ChatAnswerText } from "../ChatAnswerText/ChatAnswerText.js";
import { ChatOtherOverviewCitation } from "../ChatOtherOverviewCitation/ChatOtherOverviewCitation.js";
import styles from "./AskAnswer.module.scss";
import { askAnswerTestIds } from "./AskAnswerTestIds.js";

export interface OverviewImage {
  url: string | null;
  wide: boolean;
}

export interface AskAnswerProps {
  text: string;
  sections: ChatAnswerSections | undefined;
  citations: readonly ChatCitation[];
  stats: ChatScopeStats | undefined;
  scope: "library" | "project";
  arrived?: boolean;
  holds: (overviewId: string) => boolean;
  imageOf: (overviewId: string) => OverviewImage;
  onFollowed: (citation: OtherOverviewCitation) => void;
  onSourcesOpened: (count: number) => void;
  actions: (sources: ReactNode) => ReactNode;
  reading?: ReadingAnswer | null;
  top?: ReactNode;
  webUnavailable?: boolean | undefined;
  onAskAgain?: (() => void) | undefined;
  onWebFollowed?: (() => void) | undefined;
}

const othersOf = (cited: readonly ChatCitation[]) => cited.flatMap((citation) => ("overviewId" in citation ? [citation] : []));

export const AskAnswer = ({
  text,
  sections,
  citations,
  stats,
  scope,
  arrived = false,
  holds,
  imageOf,
  onFollowed,
  onSourcesOpened,
  actions,
  reading = null,
  top,
  webUnavailable = false,
  onAskAgain,
  onWebFollowed,
}: AskAnswerProps) => {
  const root = useRef<HTMLDivElement | null>(null);
  const taller = useTallerThanView(root);
  const scopeSources = scope === "project" ? "From this project" : "Your overviews";
  const origins: SourceOriginLabels = {
    source: scopeSources,
    sourceIcon: "fileText",
    overviews: scopeSources,
    notFrom: scope === "project" ? "Not from this project" : "Not from your overviews",
  };
  const web = citations
    .filter(isWebCitation)
    .filter((citation, index, all) => all.findIndex((each) => each.url === citation.url) === index);
  const chipsOf = (cited: readonly ChatCitation[]): ChatChip[] => [
    ...othersOf(cited).map((citation, index) => {
      const image = imageOf(citation.overviewId);
      return {
        label: otherOverviewChipLabel(citation),
        chip: (
          <ChatOtherOverviewCitation
            key={`${citationKey(citation)}-${index}`}
            citation={citation}
            held={holds(citation.overviewId)}
            imageUrl={image.url}
            wide={image.wide}
            onFollowed={onFollowed}
          />
        ),
      };
    }),
    ...cited.filter(isWebCitation).map((citation) => ({
      label: citation.url,
      chip: <ChatWebCitation key={citation.url} citation={citation} onFollowed={onWebFollowed} />,
    })),
  ];
  const listed = othersOf(citations).filter(
    (citation, index, all) => all.findIndex((each) => citationKey(each) === citationKey(citation)) === index,
  );
  const sourcesMenu =
    listed.length + web.length === 0 ? null : (
      <ChatSourcesMenu count={listed.length + web.length} onOpened={onSourcesOpened}>
        <WebSourcesSplit
          sourceLabel={origins.overviews}
          chips={chipsOf(listed).map((each) => each.chip)}
          web={web}
          onWebFollowed={onWebFollowed}
        />
      </ChatSourcesMenu>
    );
  return (
    <SpokenSentenceProvider value={reading}>
      <div className={`${styles.root} ${arrived ? styles.arrived : ""}`} ref={root} data-testid={askAnswerTestIds.root}>
        {taller && top !== undefined && <div className={styles.top}>{top}</div>}
        {webUnavailable && <WebUnavailableNote from={scope === "project" ? "this project" : "your overviews"} onAskAgain={onAskAgain} />}
        <div className={styles.text}>
          {sections === undefined ? (
            <ChatAnswerText text={text} place={{ part: "text" }} />
          ) : (
            <ChatAnswerSectionsView sections={sections} chipsOf={chipsOf} origins={origins} />
          )}
        </div>
        {stats !== undefined && (
          <p className={styles.stats} data-testid={askAnswerTestIds.stats}>
            {askStatsLine(stats, scope, web.length)}
          </p>
        )}
        {actions(sourcesMenu)}
      </div>
    </SpokenSentenceProvider>
  );
};
