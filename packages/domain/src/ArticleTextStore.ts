import type { VideoId } from "./Brands.js";
import type { StoredArticleText } from "./StoredArticleText.js";

// Rows beside transcripts, deleted with them: docs/features/article-text.md, "Where it lives".
export interface ArticleTextStore {
  getArticleText(key: VideoId): Promise<StoredArticleText | null>;
  saveArticleText(text: StoredArticleText): Promise<void>;
}
