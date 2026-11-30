import { queryOptions, useQuery } from "@tanstack/react-query";
import { isArticleText, type ArticleTextStore, type KeptSourceText, type StoredArticleText, type VideoId } from "@overview/domain";
import { useStores } from "../../../stores/StoresContext.js";
import { useSync } from "../../sync/SyncContext.js";
import { transcriptKeys } from "../transcriptKeys.js";

type FetchKept = ((key: VideoId) => Promise<KeptSourceText | null>) | null;

const articleOnly = (kept: KeptSourceText | null): StoredArticleText | null => (kept !== null && isArticleText(kept) ? kept : null);

// The device's copy first, then the account's: a page is never read again to fill a miss (docs/features/article-text.md).
export const articleTextQueryOptions = (store: ArticleTextStore, key: VideoId | null, fetchKept: FetchKept) =>
  queryOptions({
    queryKey: transcriptKeys.article(key, fetchKept !== null),
    queryFn: async () => {
      if (key === null) {
        return null;
      }
      const held = await store.getArticleText(key);
      if (held !== null || fetchKept === null) {
        return held;
      }
      return articleOnly(await fetchKept(key));
    },
    enabled: key !== null,
  });

export const useArticleTextQuery = (key: VideoId | null) => {
  const { transcriptStore } = useStores();
  const { fetchTranscript } = useSync();
  return useQuery(articleTextQueryOptions(transcriptStore, key, fetchTranscript));
};
