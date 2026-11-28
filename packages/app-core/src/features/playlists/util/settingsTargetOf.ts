import type { PlaylistTarget } from "../components/PlaylistFollowFlow/PlaylistFollowFlow.js";
import { youTubeLink } from "../../newOverview/util/parseYouTubeUrl.js";

// A playlist link pasted here means the playlist, even when it opens one of its videos.
export const settingsTargetOf = (url: string): PlaylistTarget | null => {
  const link = youTubeLink(url);
  if (link === null || link.kind === "video") {
    return null;
  }
  if (link.kind === "unfollowable") {
    return { kind: "unfollowable", list: link.list, videoUrl: null };
  }
  return { kind: "playlist", playlistId: link.playlistId };
};
