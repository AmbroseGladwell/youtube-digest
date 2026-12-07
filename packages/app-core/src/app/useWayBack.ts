import type { MouseEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { useOverviewsWithStateQuery } from "../features/overviews/queries/overviewsWithStateQuery.js";
import { libraryEntryId, libraryEntryTitle } from "../features/overviews/types/LibraryEntry.js";
import { useProjectsQuery } from "../features/projects/queries/projectsQuery.js";
import { entryBehind, type HistoryEntry } from "../shell/AppShell/historyTrail.js";
import { useHistoryTrailNow } from "./HistoryTrailContext.js";
import { placeOf, type Place } from "./placeOf.js";

export interface WayBack {
  to: string;
  label: string;
  follow: (event: MouseEvent<HTMLAnchorElement>) => void;
}

export interface WayBackOptions {
  to: string;
  label: string;
  libraryLabel?: string;
  passOver?: (place: Place) => boolean;
  toOverview?: boolean;
}

const plainClick = (event: MouseEvent<HTMLAnchorElement>): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

const LABELS: Record<Exclude<Place["kind"], "project" | "library" | "overview">, string> = {
  projects: "All projects",
  ask: "Ask",
  queue: "Queue",
  settings: "Settings",
  settingsSection: "Settings",
};

// Why the page behind and not a fixed parent: docs/features/back-within-reach.md, "Back to where you were".
export const useWayBack = ({
  to,
  label,
  libraryLabel = "All overviews",
  passOver = () => false,
  toOverview = false,
}: WayBackOptions): WayBack => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const trail = useHistoryTrailNow();
  const projects = useProjectsQuery().data;
  const library = useOverviewsWithStateQuery().data;

  const skipped = (entry: HistoryEntry): boolean => {
    const place = placeOf(entry.pathname);
    return entry.pathname === pathname || (place !== null && passOver(place));
  };
  const behind = entryBehind(trail, skipped);
  const place = behind === null ? null : placeOf(behind.entry.pathname);

  if (behind === null || place === null || (place.kind === "overview" && !toOverview)) {
    return { to, label, follow: () => undefined };
  }

  const nameOf = (known: Place): string => {
    switch (known.kind) {
      case "library":
        return libraryLabel;
      case "overview": {
        const entry = library?.find((each) => libraryEntryId(each) === known.overviewId);
        return (entry === undefined ? null : libraryEntryTitle(entry)) ?? "Overview";
      }
      case "project":
        return projects?.find((project) => project.id === known.projectId)?.name ?? "Project";
      default:
        return LABELS[known.kind];
    }
  };

  return {
    to: `${behind.entry.pathname}${behind.entry.search ?? ""}`,
    label: nameOf(place),
    follow: (event) => {
      if (!plainClick(event)) {
        return;
      }
      event.preventDefault();
      void navigate(-behind.steps);
    },
  };
};
