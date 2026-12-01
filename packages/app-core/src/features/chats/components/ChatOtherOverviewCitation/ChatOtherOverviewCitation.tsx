import { formatTimestamp, type OtherOverviewCitation, type OverviewPart } from "@overview/domain";
import { ARTICLE_PARAGRAPH_STATE } from "../../../reader/util/articleParagraphFromLocation.js";
import { CITED_PLACE_STATE } from "../../../reader/util/citedPlaceFromLocation.js";
import { Routes } from "../../../../app/Routes.js";
import { ChatSourceChip } from "../ChatSourceChip/ChatSourceChip.js";
import { chatOtherOverviewCitationTestIds } from "./ChatOtherOverviewCitationTestIds.js";

export interface ChatOtherOverviewCitationProps {
  citation: OtherOverviewCitation;
  held: boolean;
  imageUrl?: string | null | undefined;
  wide?: boolean | undefined;
  onFollowed: (citation: OtherOverviewCitation) => void;
}

const NUMBERED: Partial<Record<OverviewPart, string>> = { keyPoint: "Key point", step: "Step", method: "Method step", chapter: "Chapter" };
const SECTION: Record<OverviewPart, string> = {
  verdict: "Verdict",
  dubiousClaim: "Why it's dubious",
  keyPoint: "Key points",
  step: "The steps it gives",
  howToApply: "How to apply",
  selling: "What it's selling",
  watchAnyway: "Watch it anyway",
  chapter: "Chapters",
  ingredient: "Ingredients",
  method: "Method",
};

export const PAGE_TEXT_PLACE = "The page's text";

export const otherOverviewCitationPlace = ({
  item,
  range,
  paragraph,
}: Pick<OtherOverviewCitation, "item" | "range" | "paragraph">): string | undefined => {
  if (paragraph !== undefined) {
    return PAGE_TEXT_PLACE;
  }
  if (range !== undefined) {
    return formatTimestamp(range.startMs);
  }
  if (item === null) {
    return undefined;
  }
  const numbered = NUMBERED[item.part];
  return numbered === undefined ? SECTION[item.part] : `${numbered} ${item.index + 1}`;
};

const arrivalState = ({ item, paragraph }: OtherOverviewCitation): { state?: Record<string, unknown> } => {
  if (paragraph !== undefined) {
    return { state: { [ARTICLE_PARAGRAPH_STATE]: paragraph } };
  }
  return item === null ? {} : { state: { [CITED_PLACE_STATE]: item } };
};

export const ChatOtherOverviewCitation = ({ citation, held, imageUrl, wide, onFollowed }: ChatOtherOverviewCitationProps) => {
  const place = otherOverviewCitationPlace(citation);
  const label = place === undefined ? citation.title : `${citation.title} · ${place}`;
  return (
    <ChatSourceChip
      title={citation.title}
      detail={held ? place : undefined}
      label={`Open your overview ${label}`}
      imageUrl={held ? imageUrl : null}
      wide={wide}
      deleted={!held}
      deletedDetail="an overview you deleted"
      to={Routes.overview(citation.overviewId)}
      {...arrivalState(citation)}
      onFollow={() => onFollowed(citation)}
      testId={held ? chatOtherOverviewCitationTestIds.link : chatOtherOverviewCitationTestIds.gone}
    />
  );
};
