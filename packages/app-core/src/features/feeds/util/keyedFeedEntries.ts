import type { FeedSnapshot } from "@overview/domain";
import type { KeyedFeedEntry } from "../types/KeyedFeedEntry.js";
import { feedEntrySourceKey } from "./feedEntrySourceKey.js";
import { feedEntryUrl } from "./feedEntryUrl.js";

// An entry with nothing to make, a video with no id or a post with no page, is left out.
export const keyedFeedEntries = async (snapshot: FeedSnapshot): Promise<KeyedFeedEntry[]> => {
  const all = await Promise.all(
    snapshot.entries.map(async (entry) => {
      const [sourceKey, url] = [await feedEntrySourceKey(snapshot.feedUrl, entry), feedEntryUrl(entry)];
      return sourceKey === null || url === null ? [] : [{ entry, sourceKey, url }];
    }),
  );
  return all.flat();
};
