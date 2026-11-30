import type { StoredArticleText } from "@overview/domain";
import { ChatSourceChip } from "../ChatSourceChip/ChatSourceChip.js";
import { chatParagraphCitationTestIds } from "./ChatParagraphCitationTestIds.js";
import { PAGE_TEXT_PLACE } from "../ChatOtherOverviewCitation/ChatOtherOverviewCitation.js";

export interface ChatParagraphCitationProps {
  paragraph: number;
  text: StoredArticleText | null;
  onFollowed: ((paragraph: number) => void) | null;
}

export const paragraphText = (text: StoredArticleText | null, paragraph: number): string | null =>
  text?.sections.flatMap((section) => section.paragraphs).find((each) => each.number === paragraph)?.text ?? null;

const OPENING_WORDS = 12;

const openingOf = (said: string): string => {
  const words = said.split(/\s+/);
  return words.length <= OPENING_WORDS ? said : `${words.slice(0, OPENING_WORDS).join(" ")}…`;
};

// Named by its own opening words: readers never see paragraph numbers (OV-432).
export const ChatParagraphCitation = ({ paragraph, text, onFollowed }: ChatParagraphCitationProps) => {
  const said = paragraphText(text, paragraph);
  if (said === null || onFollowed === null) {
    return (
      <ChatSourceChip title={PAGE_TEXT_PLACE} icon="scrollText" label="From the page's text" testId={chatParagraphCitationTestIds.pill} />
    );
  }
  return (
    <ChatSourceChip
      title={openingOf(said)}
      icon="scrollText"
      label={`Read it in the page's text: ${openingOf(said)}`}
      onPress={() => onFollowed(paragraph)}
      testId={chatParagraphCitationTestIds.pill}
    />
  );
};
