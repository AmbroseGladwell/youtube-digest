import type { Overview } from "./Overview.js";
import { isWrittenNote } from "./Source.js";

// docs/features/chats.md, "Articles and recipe pages".
export type ChatSourceKind = "video" | "episode" | "article" | "recipe";

export const chatSourceKind = (note: Pick<Overview, "source" | "recipe"> & { article?: Overview["article"] }): ChatSourceKind => {
  const { source, recipe } = note;
  if (source.kind === "podcast") {
    return "episode";
  }
  if (isWrittenNote(note)) {
    return recipe === null ? "article" : "recipe";
  }
  return "video";
};

export const answeredFromOverviewAlone = (kind: ChatSourceKind): kind is "article" | "recipe" => kind === "article" || kind === "recipe";
