import { expect } from "@playwright/experimental-ct-react";
import type { ChatAnswerSources } from "@overview/domain";
import { answersFromChooserTestIds } from "../../src/features/chats/components/AnswersFromChooser/AnswersFromChooserTestIds.js";
import { askedWithTagTestIds } from "../../src/features/chats/components/AskedWithTag/AskedWithTagTestIds.js";
import { chatAnswerTestIds } from "../../src/features/chats/components/ChatAnswer/ChatAnswerTestIds.js";
import { chatWebCitationTestIds } from "../../src/features/chats/components/ChatWebCitation/ChatWebCitationTestIds.js";
import { webSearchWaitTestIds } from "../../src/features/chats/components/WebSearchWait/WebSearchWaitTestIds.js";
import { bottomSheetTestIds } from "../../src/components/shared/BottomSheet/BottomSheetTestIds.js";
import { PageObject } from "./PageObject.testHelper.js";

// Where answers come from, in any chat's composer and answers (OV-315).
export class AnswersFromPageObject extends PageObject {
  private button = () => this.get(answersFromChooserTestIds.button);
  private menu = () => this.page.getByTestId(answersFromChooserTestIds.menu);

  verifyChooserReads = (name: string, label: string) =>
    this.step(`verifyChooserReads ${name} ${label}`, async () => {
      await expect(this.button()).toHaveAccessibleName(`Answers come from: ${name}`);
      await expect(this.button()).toHaveText(label);
    });

  open = () => this.step("open", () => this.click(this.button()));

  focusButton = () => this.step("focusButton", () => this.button().focus());

  press = (key: string) => this.step(`press ${key}`, () => this.page.keyboard.press(key));

  verifyMenuReads = (options: string[], foot: string) =>
    this.step(`verifyMenuReads ${options.join(" | ")}`, async () => {
      await expect(this.menu().getByRole("menuitemradio")).toHaveText(options.map((option) => new RegExp(`^${escaped(option)}`)));
      await expect(this.menu()).toContainText(foot);
    });

  verifyChecked = (name: string) =>
    this.step(`verifyChecked ${name}`, async () => {
      const checked = this.menu().getByRole("menuitemradio", { checked: true });
      await expect(checked).toHaveCount(1);
      await expect(checked).toContainText(name);
    });

  verifyFocusedOn = (name: string) =>
    this.step(`verifyFocusedOn ${name}`, () =>
      expect(this.menu().getByRole("menuitemradio", { name: new RegExp(`^${escaped(name)}`) })).toBeFocused(),
    );

  choose = (mode: ChatAnswerSources) =>
    this.step(`choose ${mode}`, async () => {
      if (!(await this.menu().isVisible())) {
        await this.open();
      }
      await this.click(this.page.getByTestId(answersFromChooserTestIds.option(mode)));
      await expect(this.menu()).toHaveCount(0);
    });

  verifyAnnounced = (text: string) =>
    this.step(`verifyAnnounced ${text}`, () => expect(this.get(answersFromChooserTestIds.announcement)).toHaveText(text));

  verifyMenuIsSheet = (sheet: boolean) =>
    this.step(`verifyMenuIsSheet ${sheet}`, () =>
      expect(this.page.getByTestId(answersFromChooserTestIds.sheet).getByTestId(answersFromChooserTestIds.menu)).toHaveCount(sheet ? 1 : 0),
    );

  verifyClosed = () => this.step("verifyClosed", () => expect(this.menu()).toHaveCount(0));

  verifyButtonIsFocused = () => this.step("verifyButtonIsFocused", () => expect(this.button()).toBeFocused());

  verifyAskedWith = (names: string[]) =>
    this.step(`verifyAskedWith ${names.join(" | ")}`, () =>
      expect(this.get(askedWithTagTestIds.root)).toHaveText(names.map((name) => new RegExp(`Asked with: ${escaped(name)}$`))),
    );

  verifySearching = () =>
    this.step("verifySearching", async () => {
      await expect(this.get(webSearchWaitTestIds.step).first()).toHaveText("Searching the web · About 15 seconds");
    });

  verifyReading = (pages: number, domains: string[]) =>
    this.step(`verifyReading ${pages}`, async () => {
      await expect(this.get(webSearchWaitTestIds.step).nth(1)).toHaveText(`Reading ${pages} pages · Then the answer`);
      await expect(this.get(webSearchWaitTestIds.page)).toHaveText(domains.map((domain) => new RegExp(`^${escaped(domain)}`)));
    });

  verifySlowReads = (text: string) =>
    this.step(`verifySlowReads ${text}`, () => expect(this.get(webSearchWaitTestIds.slow)).toHaveText(text));

  verifyFoldedReads = (text: string) =>
    this.step(`verifyFoldedReads ${text}`, () => expect(this.get(webSearchWaitTestIds.read)).toHaveText(text));

  verifyNoWebWait = () => this.step("verifyNoWebWait", () => expect(this.get(webSearchWaitTestIds.root)).toHaveCount(0));

  verifyWebChipsNamed = (names: string[]) =>
    this.step(`verifyWebChipsNamed ${names.join(" | ")}`, async () => {
      const chips = this.get(chatAnswerTestIds.origin).getByTestId(chatWebCitationTestIds.root);
      await expect(chips).toHaveCount(names.length);
      for (const [index, name] of names.entries()) {
        await expect(chips.nth(index)).toHaveAccessibleName(name);
        await expect(chips.nth(index)).toHaveAttribute("target", "_blank");
      }
    });

  verifyOriginLabels = (labels: string[]) =>
    this.step(`verifyOriginLabels ${labels.join(" | ")}`, () => expect(this.get(chatAnswerTestIds.origin).locator("p")).toHaveText(labels));

  verifyNotFromReads = (labels: string[]) =>
    this.step(`verifyNotFromReads ${labels.join(" | ")}`, () => expect(this.get(chatAnswerTestIds.notFrom)).toHaveText(labels));

  verifyWebUnavailableReads = (text: string | null) =>
    this.step(`verifyWebUnavailableReads ${text}`, () =>
      text === null
        ? expect(this.get(chatAnswerTestIds.webUnavailable)).toHaveCount(0)
        : expect(this.get(chatAnswerTestIds.webUnavailable)).toHaveText(text),
    );

  askAgain = () => this.step("askAgain", () => this.click(this.get(chatAnswerTestIds.askAgain)));

  verifySheetTitle = (title: string) =>
    this.step(`verifySheetTitle ${title}`, () => expect(this.page.getByTestId(answersFromChooserTestIds.sheet)).toContainText(title));

  closeSheet = () =>
    this.step("closeSheet", () => this.page.getByTestId(answersFromChooserTestIds.sheet).getByTestId(bottomSheetTestIds.close).click());
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
