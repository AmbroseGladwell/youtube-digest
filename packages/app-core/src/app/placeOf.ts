import { SETTINGS_SECTION_IDS, type SettingsSectionId } from "../features/settings/SettingsSectionId.js";
import { Routes } from "./Routes.js";

export type Place =
  | { kind: "library" }
  | { kind: "projects" }
  | { kind: "project"; projectId: string }
  | { kind: "overview"; overviewId: string }
  | { kind: "ask" }
  | { kind: "queue" }
  | { kind: "settings" }
  | { kind: "settingsSection"; section: SettingsSectionId };

const isSettingsSection = (value: string): value is SettingsSectionId => {
  return (SETTINGS_SECTION_IDS as readonly string[]).includes(value);
};

const FIXED_PLACES: Record<string, Place> = {
  [Routes.home()]: { kind: "library" },
  [Routes.projects()]: { kind: "projects" },
  [Routes.ask()]: { kind: "ask" },
  [Routes.queue()]: { kind: "queue" },
  [Routes.settings()]: { kind: "settings" },
};

// Only the pages a back link may name; sign-in, onboarding and the policy pages are never a place to go back to.
export const placeOf = (pathname: string): Place | null => {
  const fixed = FIXED_PLACES[pathname];
  if (fixed !== undefined) {
    return fixed;
  }
  const [, first, second, ...rest] = pathname.split("/");
  if (second === undefined || second === "" || rest.length > 0) {
    return null;
  }
  const id = decodeURIComponent(second);
  if (`/${first}/` === Routes.project("")) {
    return { kind: "project", projectId: id };
  }
  if (`/${first}/` === Routes.overview("")) {
    return { kind: "overview", overviewId: id };
  }
  if (`/${first}/` === Routes.settingsSection("" as SettingsSectionId) && isSettingsSection(id)) {
    return { kind: "settingsSection", section: id };
  }
  return null;
};
