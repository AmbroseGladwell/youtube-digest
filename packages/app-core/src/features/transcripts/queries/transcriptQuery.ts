import { queryOptions, useQuery } from "@tanstack/react-query";
import { isArticleText, type KeptSourceText, type StoredTranscript, type TranscriptStore, type VideoId } from "@overview/domain";
import { useStores } from "../../../stores/StoresContext.js";
import { useSync } from "../../sync/SyncContext.js";
import { transcriptKeys } from "../transcriptKeys.js";

type FetchTranscript = ((videoId: VideoId) => Promise<KeptSourceText | null>) | null;

const timedOnly = (kept: KeptSourceText | null): StoredTranscript | null => (kept === null || isArticleText(kept) ? null : kept);

export const transcriptQueryOptions = (transcriptStore: TranscriptStore, videoId: VideoId | null, fetchTranscript: FetchTranscript) =>
  queryOptions({
    queryKey: transcriptKeys.detail(videoId, fetchTranscript !== null),
    queryFn: async () => {
      if (videoId === null) {
        return null;
      }
      const held = await transcriptStore.getTranscript(videoId);
      if (held !== null || fetchTranscript === null) {
        return held;
      }
      return timedOnly(await fetchTranscript(videoId));
    },
    enabled: videoId !== null,
  });

export const useTranscriptQuery = (videoId: VideoId | null) => {
  const { transcriptStore } = useStores();
  const { fetchTranscript } = useSync();
  return useQuery(transcriptQueryOptions(transcriptStore, videoId, fetchTranscript));
};
