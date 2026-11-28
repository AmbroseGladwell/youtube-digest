import { useMemo } from "react";
import { createFetchFeedApi, type FeedApi } from "@overview/sync";
import { useKnownApiUrl } from "../sync/useKnownApiUrl.js";
import { useSyncConnection } from "../sync/useSyncConnection.js";

export interface FeedApiAccess {
  api: FeedApi;
  library: string;
}

// Null signed out or with no server: following needs an account (docs/features/followed-feeds.md, "The routes").
export const useFeedApi = (): FeedApiAccess | null => {
  const apiUrl = useKnownApiUrl();
  const { connection } = useSyncConnection();
  return useMemo(
    () =>
      apiUrl === null || connection.accountId === null
        ? null
        : { api: createFetchFeedApi({ baseUrl: apiUrl, token: connection.token }), library: `${connection.accountId}|${apiUrl}` },
    [apiUrl, connection.accountId, connection.token],
  );
};
