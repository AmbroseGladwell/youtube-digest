import type { ChatAnswerSources } from "@overview/domain";

export const answersFromChooserTestIds = {
  button: "AnswersFromChooser.button",
  menu: "AnswersFromChooser.menu",
  sheet: "AnswersFromChooser.sheet",
  announcement: "AnswersFromChooser.announcement",
  option: (mode: ChatAnswerSources) => `AnswersFromChooser.option.${mode}`,
};
