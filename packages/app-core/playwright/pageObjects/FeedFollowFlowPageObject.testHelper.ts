import { expect } from "@playwright/experimental-ct-react";
import { feedChoicesTestIds } from "../../src/features/feeds/components/FeedChoices/FeedChoicesTestIds.js";
import { feedFollowFlowTestIds } from "../../src/features/feeds/components/FeedFollowFlow/FeedFollowFlowTestIds.js";
import { feedMessageTestIds } from "../../src/features/feeds/components/FeedMessage/FeedMessageTestIds.js";
import { feedPreviewTestIds } from "../../src/features/feeds/components/FeedPreview/FeedPreviewTestIds.js";
import { followOfferTestIds } from "../../src/features/feeds/components/FollowOffer/FollowOfferTestIds.js";
import { PageObject } from "./PageObject.testHelper.js";

export class FeedFollowFlowPageObject extends PageObject {
  verifyPreview = (kind: string, title: string) =>
    this.step(`verifyPreview ${kind} ${title}`, async () => {
      await expect(this.get(feedPreviewTestIds.kind)).toHaveText(kind);
      await expect(this.get(feedPreviewTestIds.title)).toHaveText(title);
      await expect(this.get(feedPreviewTestIds.title)).toBeFocused();
    });

  verifyFacts = (text: string) => this.step(`verifyFacts ${text}`, () => expect(this.get(feedPreviewTestIds.facts)).toContainText(text));

  verifyPaceLine = (text: string) =>
    this.step(`verifyPaceLine ${text}`, () => expect(this.get(feedPreviewTestIds.paceLine)).toContainText(text));

  verifyLatest = (titles: string[]) =>
    this.step(`verifyLatest ${titles.join(", ")}`, () => expect(this.get(feedPreviewTestIds.latest).locator("b")).toHaveText(titles));

  verifySummary = (text: string) => this.step(`verifySummary ${text}`, () => expect(this.get(feedPreviewTestIds.summary)).toHaveText(text));

  choose = (pace: string, order: string) =>
    this.step(`choose ${pace} ${order}`, async () => {
      await this.click(feedPreviewTestIds.change);
      await this.expectToBeVisible(feedChoicesTestIds.root);
      await this.get(feedChoicesTestIds.pace(pace)).click();
      await this.get(feedChoicesTestIds.order(order)).click();
      await this.click(feedFollowFlowTestIds.action("choicesDone"));
    });

  verifyBackfillLabel = (text: string) =>
    this.step(`verifyBackfillLabel ${text}`, () => expect(this.get(feedPreviewTestIds.backfill)).toHaveText(text));

  followWithBackfill = () => this.step("followWithBackfill", () => this.click(feedPreviewTestIds.backfill));

  followOnlyNew = () => this.step("followOnlyNew", () => this.click(feedPreviewTestIds.onlyNew));

  verifyMessage = (heading: string) =>
    this.step(`verifyMessage ${heading}`, async () => {
      await expect(this.get(feedMessageTestIds.heading)).toHaveText(heading);
      await expect(this.get(feedMessageTestIds.heading)).toBeFocused();
    });

  verifyHasAction = (name: string, present: boolean) =>
    this.step(`verifyHasAction ${name} ${present}`, () => this.expectToHaveCount(feedFollowFlowTestIds.action(name), present ? 1 : 0));

  chooseAction = (name: string) => this.step(`chooseAction ${name}`, () => this.click(feedFollowFlowTestIds.action(name)));

  verifyPreviewCanBeUsed = () =>
    this.step("verifyPreviewCanBeUsed", () => this.verifyControlsCanBeReached(this.get(feedFollowFlowTestIds.sheet)));

  openOffer = (text: string) =>
    this.step(`openOffer ${text}`, async () => {
      await expect(this.get(followOfferTestIds.offer)).toHaveText(text);
      await this.click(followOfferTestIds.offer);
    });

  verifyFollowingLine = (text: string) =>
    this.step(`verifyFollowingLine ${text}`, () => expect(this.get(followOfferTestIds.following)).toHaveText(text));

  verifyIsHidden = () => this.step("verifyIsHidden", () => expect(this.get(feedFollowFlowTestIds.sheet)).toBeHidden());
}
