import type { ChatAnswerSources } from "@overview/domain";
import type { StrokeIconName } from "../../../components/shared/StrokeIcon/StrokeIcon.js";

export type AnswersFromScope = { kind: "overview"; noun: string } | { kind: "library" } | { kind: "project" };

export interface AnswersFromMode {
  name: string;
  line: string;
}

export interface AnswersFromWords {
  modes: Record<ChatAnswerSources, AnswersFromMode>;
  short: Record<Exclude<ChatAnswerSources, "source">, string>;
  foot: string;
  notFrom: string;
  webPlaceholder: string;
  scopeIcon: StrokeIconName;
}

export const ANSWERS_FROM_ORDER: readonly ChatAnswerSources[] = ["both", "source", "web"];

const WEB_ONLY = "Web only";
const ABOUT_YOUR_QUESTION = "Searches the web about your question. Cites only the web.";
const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// Design 315a–315c and the decisions table (315n).
export const answersFromWords = (scope: AnswersFromScope): AnswersFromWords => {
  if (scope.kind === "library") {
    return {
      modes: {
        both: { name: "Your overviews + web", line: "Your overviews first, checked and filled in from the web" },
        source: { name: "Your overviews only", line: "Just what you’ve saved" },
        web: { name: WEB_ONLY, line: ABOUT_YOUR_QUESTION },
      },
      short: { both: "Overviews + web", web: WEB_ONLY },
      foot: "Anything not from your overviews says so. Your choice is kept for new chats.",
      notFrom: "Not from your overviews",
      webPlaceholder: "Ask the web",
      scopeIcon: "library",
    };
  }
  if (scope.kind === "project") {
    return {
      modes: {
        both: { name: "This project + web", line: "This project’s overviews first, checked and filled in from the web" },
        source: { name: "This project only", line: "Just this project’s overviews" },
        web: { name: WEB_ONLY, line: ABOUT_YOUR_QUESTION },
      },
      short: { both: "Project + web", web: WEB_ONLY },
      foot: "Anything not from this project says so. Your choice is kept for new chats.",
      notFrom: "Not from this project",
      webPlaceholder: "Ask the web about this project",
      scopeIcon: "folder",
    };
  }
  const { noun } = scope;
  return {
    modes: {
      both: { name: `This ${noun} + web`, line: `The ${noun} first, checked and filled in from the web` },
      source: { name: `This ${noun} only`, line: `Just the ${noun} and its overview` },
      web: { name: WEB_ONLY, line: `Searches the web about this ${noun}. Cites only the web.` },
    },
    short: { both: `${capitalised(noun)} + web`, web: WEB_ONLY },
    foot: `Anything not from the ${noun} says so. Your choice is kept for new chats.`,
    notFrom: `Not from the ${noun}`,
    webPlaceholder: `Ask the web about this ${noun}`,
    scopeIcon: "file",
  };
};

export const overviewScopeOf = (noun: string): AnswersFromScope => ({ kind: "overview", noun });
