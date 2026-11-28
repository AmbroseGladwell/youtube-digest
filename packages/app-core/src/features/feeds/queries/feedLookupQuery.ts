import { queryOptions, useQuery } from "@tanstack/react-query";
import type { FeedRead } from "@overview/domain";
import { feedKeys } from "../feedKeys.js";
import { useFeedApi } from "../useFeedApi.js";

export const useFeedLookupQuery = (link: string | null) => {
  const access = useFeedApi();
  return useQuery(
    queryOptions({
      queryKey: feedKeys.lookup(access?.library ?? null, link),
      queryFn: (): Promise<FeedRead> => access!.api.lookUp(link!),
      enabled: access !== null && link !== null,
      retry: false,
      staleTime: 60_000,
    }),
  );
};
