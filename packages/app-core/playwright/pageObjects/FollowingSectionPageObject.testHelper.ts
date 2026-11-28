import { expect } from "@playwright/experimental-ct-react";
import { followedFeedRowTestIds } from "../../src/features/feeds/components/FollowedFeedRow/FollowedFeedRowTestIds.js";
import { followingSectionTestIds } from "../../src/features/feeds/components/FollowingSection/FollowingSectionTestIds.js";
import { FeedFollowFlowPageObject } from "./FeedFollowFlowPageObject.testHelper.js";
import { PageObject } from "./PageObject.testHelper.js";

export class FollowingSectionPageObject extends PageObject {
  get flow(): FeedFollowFlowPageObject {
    return new FeedFollowFlowPageObject(this.testContext);
  }

  verifyCount = (text: string) => this.step(`verifyCount ${text}`, () => expect(this.get(followingSectionTestIds.count)).toHaveText(text));

  verifySections = (headings: string[]) =>
    this.step(`verifySections ${headings.join(", ")}`, () =>
      expect(this.get(followingSectionTestIds.root).locator("section h3")).toHaveText(headings),
    );

  verifyFeeds = (titles: string[]) =>
    this.step(`verifyFeeds ${titles.join(", ")}`, () => expect(this.get(followedFeedRowTestIds.title)).toHaveText(titles));

  verifyMeta = (index: number, meta: string, waiting: string | RegExp) =>
    this.step(`verifyMeta ${index} ${meta}`, async () => {
      await expect(this.get(followedFeedRowTestIds.meta).nth(index)).toHaveText(meta);
      await expect(this.get(followedFeedRowTestIds.waiting).nth(index)).toHaveText(waiting);
    });

  verifyGone = (text: string) => this.step(`verifyGone ${text}`, () => expect(this.get(followedFeedRowTestIds.gone)).toHaveText(text));

  verifyEmpty = () => this.step("verifyEmpty", () => this.expectToBeVisible(followingSectionTestIds.empty));

  paste = (url: string) =>
    this.step(`paste ${url}`, async () => {
      await this.get(followingSectionTestIds.linkInput).fill(url);
      await this.click(followingSectionTestIds.follow);
    });

  verifyLinkError = (text: string) =>
    this.step(`verifyLinkError ${text}`, () => expect(this.get(followingSectionTestIds.linkError)).toHaveText(text));

  choosePace = (title: string, pace: string) =>
    this.step(`choosePace ${title} ${pace}`, async () => {
      await this.page.getByRole("button", { name: new RegExp(`^Pace for ${title}: `) }).click();
      await this.page
        .getByRole("menu", { name: `Pace for ${title}` })
        .getByRole("menuitemradio", { name: new RegExp(`^${pace}`) })
        .click();
    });

  verifyPace = (title: string, pace: string) =>
    this.step(`verifyPace ${title} ${pace}`, () =>
      expect(this.page.getByRole("button", { name: new RegExp(`^Pace for ${title}: `) })).toContainText(pace),
    );

  unfollow = (title: string, confirmText: string) =>
    this.step(`unfollow ${title}`, async () => {
      await this.page.getByRole("button", { name: `Unfollow ${title}` }).click();
      await expect(this.get(followedFeedRowTestIds.confirm)).toContainText(confirmText);
      await this.click(followedFeedRowTestIds.confirmUnfollow);
    });

  keepFollowing = (title: string) =>
    this.step(`keepFollowing ${title}`, async () => {
      await this.page.getByRole("button", { name: `Unfollow ${title}` }).click();
      await this.click(followedFeedRowTestIds.keep);
      await expect(this.get(followedFeedRowTestIds.confirm)).toHaveCount(0);
    });
}
