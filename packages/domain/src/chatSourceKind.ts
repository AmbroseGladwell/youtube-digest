import type { Overview } from "./Overview.js";
import { isClipSource, isWrittenNote } from "./Source.js";

// docs/features/chats.md, "Articles and recipe pages".
export type ChatSourceKind = "video" | "episode" | "article" | "post" | "recipe";

export const chatSourceKind = (note: Pick<Overview, "source" | "recipe"> & { article?: Overview["article"] }): ChatSourceKind => {
  const { source, recipe } = note;
  if (source.kind === "podcast") {
    return "episode";
  }
  if (!isWrittenNote(note)) {
    return "video";
  }
  if (recipe !== null) {
    return "recipe";
  }
  return isClipSource(source) ? "post" : "article";
};

export type OverviewAloneKind = Exclude<ChatSourceKind, "video" | "episode">;

export const answeredFromOverviewAlone = (kind: ChatSourceKind): kind is OverviewAloneKind => kind !== "video" && kind !== "episode";
