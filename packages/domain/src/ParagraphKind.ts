import { z } from "zod";

export const ParagraphKind = z.enum(["paragraph", "listItem", "numberedItem", "quote", "code", "caption", "cell"]);
export type ParagraphKind = z.infer<typeof ParagraphKind>;
