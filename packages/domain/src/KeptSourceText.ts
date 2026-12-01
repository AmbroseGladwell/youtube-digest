import { z } from "zod";
import { StoredArticleText } from "./StoredArticleText.js";
import { StoredTranscript } from "./StoredTranscript.js";

// What one row of a reader's transcripts holds: docs/features/article-text.md, "Where it lives".
export const KeptSourceText = z.union([StoredArticleText, StoredTranscript]);
export type KeptSourceText = z.infer<typeof KeptSourceText>;

export const isArticleText = (text: KeptSourceText): text is StoredArticleText => "kind" in text && text.kind === "article";
