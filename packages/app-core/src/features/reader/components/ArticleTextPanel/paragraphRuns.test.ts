import { describe, expect, it } from "vitest";
import type { ArticleTextParagraph, ParagraphKind } from "@overview/domain";
import { paragraphRuns } from "./paragraphRuns.js";

const paragraph = (number: number, kind: ParagraphKind): ArticleTextParagraph => ({ number, kind, text: `Paragraph ${number}.` });

describe("paragraphRuns", () => {
  it("puts neighbouring items of one kind in one run, so a list is one list", () => {
    const runs = paragraphRuns([
      paragraph(0, "paragraph"),
      paragraph(1, "listItem"),
      paragraph(2, "listItem"),
      paragraph(3, "paragraph"),
      paragraph(4, "listItem"),
    ]);

    expect(runs.map((run) => [run.kind, run.paragraphs.map((each) => each.number)])).toEqual([
      ["paragraph", [0]],
      ["listItem", [1, 2]],
      ["paragraph", [3]],
      ["listItem", [4]],
    ]);
  });

  it("keeps a numbered list apart from a bulleted one beside it", () => {
    expect(paragraphRuns([paragraph(0, "listItem"), paragraph(1, "numberedItem")]).map((run) => run.kind)).toEqual([
      "listItem",
      "numberedItem",
    ]);
  });
});
