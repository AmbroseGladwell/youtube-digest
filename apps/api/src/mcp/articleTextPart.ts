import type { ArticleTextParagraph, ArticleTextSection, ParagraphKind, StoredArticleText } from "@overview/domain";
import { TRANSCRIPT_PAGE_CHARS } from "./transcriptPage.js";

const MARKER: Record<ParagraphKind, string> = {
  paragraph: "",
  listItem: "• ",
  numberedItem: "(numbered item) ",
  quote: "> ",
  code: "(code) ",
  caption: "(caption) ",
  cell: "(table cell) ",
};

export interface ArticleTextPart {
  text: string;
  first: number;
  last: number;
  next: number | null;
}

const headingLine = (section: ArticleTextSection, url: string): string | null => {
  if (section.heading === null) {
    return null;
  }
  const hashes = "#".repeat(Math.max(2, section.level ?? 2));
  return section.anchor === null ? `${hashes} ${section.heading}` : `${hashes} [${section.heading}](${url}#${section.anchor})`;
};

const paragraphLine = ({ number, kind, text }: ArticleTextParagraph): string => `[${number}] ${MARKER[kind]}${text}`;

// Paragraphs are numbered 0, 1, 2… across the article, so a paragraph number is also where a part starts.
export const articleTextPart = (
  article: StoredArticleText,
  url: string,
  first: number,
  maxChars = TRANSCRIPT_PAGE_CHARS,
): ArticleTextPart => {
  const lines: string[] = [];
  let chars = 0;
  let last = first - 1;
  let total = 0;
  for (const section of article.sections) {
    let headed = false;
    for (const paragraph of section.paragraphs) {
      total = paragraph.number + 1;
      if (paragraph.number < first || (last >= first && chars + paragraph.text.length > maxChars) || last !== paragraph.number - 1) {
        continue;
      }
      const heading = headed ? null : headingLine(section, url);
      if (heading !== null) {
        lines.push(heading);
      }
      headed = true;
      lines.push(paragraphLine(paragraph));
      chars += paragraph.text.length;
      last = paragraph.number;
    }
  }
  return { text: lines.join("\n\n"), first, last, next: last + 1 < total ? last + 1 : null };
};
