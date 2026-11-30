import type { ArticleTextSection, ParagraphKind, StoredArticleText } from "@overview/domain";

export interface ParagraphPassage {
  id: string;
  paragraph: number;
  text: string;
}

const MARKER: Record<ParagraphKind, string> = {
  paragraph: "",
  listItem: "• ",
  numberedItem: "(numbered item) ",
  quote: "> ",
  code: "(code) ",
  caption: "(caption) ",
  cell: "(table cell) ",
};

export const paragraphPassageId = (paragraph: number): string => `p${paragraph + 1}`;

export const articlePassages = (text: StoredArticleText): ParagraphPassage[] =>
  text.sections.flatMap((section) =>
    section.paragraphs.map((paragraph) => ({
      id: paragraphPassageId(paragraph.number),
      paragraph: paragraph.number,
      text: paragraph.text,
    })),
  );

const sectionBlock = (section: ArticleTextSection): string => {
  const lines = section.paragraphs.map(
    (paragraph) => `[${paragraphPassageId(paragraph.number)}] ${MARKER[paragraph.kind]}${paragraph.text}`,
  );
  return section.heading === null ? lines.join("\n") : [`## ${section.heading}`, ...lines].join("\n");
};

export const articleTextBlocks = (text: StoredArticleText): string => text.sections.map(sectionBlock).join("\n\n");
