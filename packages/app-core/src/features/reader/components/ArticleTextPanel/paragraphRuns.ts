import type { ArticleTextParagraph, ParagraphKind } from "@overview/domain";

export interface ParagraphRun {
  kind: ParagraphKind;
  paragraphs: ArticleTextParagraph[];
}

// Neighbouring items of one kind make one list.
export const paragraphRuns = (paragraphs: readonly ArticleTextParagraph[]): ParagraphRun[] =>
  paragraphs.reduce<ParagraphRun[]>((runs, paragraph) => {
    const last = runs.at(-1);
    if (last !== undefined && last.kind === paragraph.kind) {
      last.paragraphs.push(paragraph);
      return runs;
    }
    return [...runs, { kind: paragraph.kind, paragraphs: [paragraph] }];
  }, []);
