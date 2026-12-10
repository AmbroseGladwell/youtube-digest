import type { ChatAnswerSections, Overview, WebCitation } from "@overview/domain";
import { test, expect } from "../../support/fixtures.testHelper.js";
import { SIMULATED_EMAIL } from "../../network/BackendSimulator.testHelper.js";
import { makeOverview } from "../../../src/features/overviews/types/OverviewFactory.testHelper.js";

const SIGNED_IN = {
  sync: true,
  syncConnection: { apiUrl: "https://sync.test", token: null, email: SIMULATED_EMAIL, firstName: "Ada" },
};

const PHONE = { width: 390, height: 800 };

const GOV: WebCitation = { url: "https://www.gov.uk/capital-gains-tax/rates", title: "Capital Gains Tax: rates" };
const BANK: WebCitation = { url: "https://www.bankofengland.co.uk/monetary-policy", title: "bankofengland.co.uk" };
const ISA: WebCitation = { url: "https://www.gov.uk/individual-savings-accounts", title: "Individual Savings Accounts" };

const taxes = (): Overview => {
  const overview = makeOverview();
  overview.source.title = "Income streams the tax office won't tax";
  return overview;
};

const corrected: ChatAnswerSections = {
  intro: "The rates have changed since the video was made.",
  introSources: [],
  sections: [
    {
      heading: "The rates are now 18% and 24%",
      paragraphs: ["The video says 20%. Since 30 October 2024 it's 18% for basic rate taxpayers."],
      numbered: [],
      bullets: [],
      sources: [
        { citation: { startMs: 756_000, endMs: 778_000 }, relation: "" },
        { citation: GOV, relation: "" },
      ],
    },
    {
      heading: "Beyond the video",
      paragraphs: ["Held in an ISA, gilts pay no tax on their interest or their gains."],
      numbered: [],
      bullets: [],
      sources: [],
    },
  ],
  takeaway: "",
};

const answeredFromTheWeb = {
  text: "The rates have changed since the video was made.",
  citations: [{ startMs: 756_000, endMs: 778_000 }, GOV],
  inSource: true,
  sections: corrected,
  webPages: [GOV, BANK, ISA],
};

test.describe("Where answers come from (OV-315)", () => {
  test("the chooser starts on the video alone, offers the web, and a question asked with it is tagged, read from the web and cited apart", async ({
    launcher,
    backendSimulator,
  }) => {
    backendSimulator.overviews.seedSynced(taxes());
    backendSimulator.chats.answerWith(answeredFromTheWeb);
    const library = await launcher.launchExpectingLibrary(SIGNED_IN);
    const reader = await library.nthCard(0).openReader();
    await reader.chat.openFromMenu();
    const chooser = reader.chat.answersFrom;

    await chooser.verifyChooserReads("This video only", "");
    await chooser.open();
    await chooser.verifyMenuReads(
      [
        "This video + webThe video first, checked and filled in from the web",
        "This video onlyJust the video and its overview",
        "Web onlySearches the web about this video. Cites only the web.",
      ],
      "Anything not from the video says so. Your choice is kept for new chats.",
    );
    await chooser.verifyChecked("This video only");
    await chooser.choose("both");
    await chooser.verifyChooserReads("This video + web", "Video + web");
    await chooser.verifyAnnounced("Answers come from: This video + web");

    await reader.chat.ask("What are the capital gains tax rates now?");

    await chooser.verifyAskedWith(["This video + web"]);
    await chooser.verifyFoldedReads("Read 3 pages from the web");
    await chooser.verifyOriginLabels(["From the video", "From the web"]);
    await chooser.verifyWebChipsNamed(["gov.uk, web source: Capital Gains Tax: rates. Opens in a new tab"]);
    await chooser.verifyNotFromReads(["Not from the video"]);
    await chooser.verifyWebUnavailableReads(null);
    expect(backendSimulator.chats.questions().map((question) => question.answersFrom)).toEqual(["both"]);
    await expect
      .poll(() =>
        backendSimulator.analytics
          .events()
          .filter(({ name }) => name === "reader.chat.answersFromChanged" || name === "reader.chat.answered")
          .map(({ name, props }) => [
            name,
            (props as { to?: string; answersFrom?: string }).to ?? (props as { answersFrom?: string }).answersFrom,
          ]),
      )
      .toEqual([
        ["reader.chat.answersFromChanged", "both"],
        ["reader.chat.answered", "both"],
      ]);
  });

  test("the choice is kept for new chats, and web only changes the placeholder", async ({ launcher, backendSimulator }) => {
    backendSimulator.overviews.seedSynced(taxes());
    const library = await launcher.launchExpectingLibrary(SIGNED_IN);
    const reader = await library.nthCard(0).openReader();
    await reader.chat.openFromMenu();

    await reader.chat.answersFrom.choose("web");
    await reader.chat.verifyPlaceholderReads("Ask the web about this video");
    await reader.chat.newConversation();

    await reader.chat.answersFrom.verifyChooserReads("Web only", "Web only");
    await reader.chat.verifyPlaceholderReads("Ask the web about this video");
  });

  test("a search that failed says so above the answer, and Ask again sends the same question the same way", async ({
    launcher,
    backendSimulator,
  }) => {
    backendSimulator.overviews.seedSynced(taxes());
    backendSimulator.chats.answerWith({
      text: "The video says basic rate taxpayers pay 20% on gains.",
      citations: [{ startMs: 756_000, endMs: 778_000 }],
      webUnavailable: true,
    });
    const library = await launcher.launchExpectingLibrary(SIGNED_IN);
    const reader = await library.nthCard(0).openReader();
    await reader.chat.openFromMenu();
    await reader.chat.answersFrom.choose("both");

    await reader.chat.ask("What are the capital gains tax rates now?");

    await reader.chat.answersFrom.verifyWebUnavailableReads(
      "Couldn’t search the web just now, so this answer is from the video only. Ask again",
    );
    await reader.chat.answersFrom.verifyChooserReads("This video + web", "Video + web");
    await reader.chat.answersFrom.askAgain();
    await expect
      .poll(() => backendSimulator.chats.questions().map((question) => [question.text, question.answersFrom]))
      .toEqual([
        ["What are the capital gains tax rates now?", "both"],
        ["What are the capital gains tax rates now?", "both"],
      ]);
  });

  test("by keyboard: Enter opens on the chosen mode, arrows move, Enter chooses and Escape leaves it as it was", async ({
    launcher,
    backendSimulator,
  }) => {
    backendSimulator.overviews.seedSynced(taxes());
    const library = await launcher.launchExpectingLibrary(SIGNED_IN);
    const reader = await library.nthCard(0).openReader();
    await reader.chat.openFromMenu();
    const chooser = reader.chat.answersFrom;

    await chooser.focusButton();
    await chooser.press("Enter");
    await chooser.verifyFocusedOn("This video only");
    await chooser.press("ArrowDown");
    await chooser.verifyFocusedOn("Web only");
    await chooser.press("Enter");
    await chooser.verifyClosed();
    await chooser.verifyButtonIsFocused();
    await chooser.verifyChooserReads("Web only", "Web only");

    await chooser.press("ArrowDown");
    await chooser.verifyFocusedOn("Web only");
    await chooser.press("ArrowUp");
    await chooser.press("Escape");
    await chooser.verifyClosed();
    await chooser.verifyButtonIsFocused();
    await chooser.verifyChooserReads("Web only", "Web only");
  });

  test("on a phone the chooser is an icon and its menu a bottom sheet", async ({ page, launcher, backendSimulator }) => {
    await page.setViewportSize(PHONE);
    backendSimulator.overviews.seedSynced(taxes());
    const library = await launcher.launchExpectingLibrary(SIGNED_IN);
    const reader = await library.nthCard(0).openReader();
    await reader.chat.openFromMenu();
    const chooser = reader.chat.answersFrom;

    await chooser.open();
    await chooser.verifyMenuIsSheet(true);
    await chooser.verifySheetTitle("Answers come from");
    await chooser.choose("both");

    await chooser.verifyChooserReads("This video + web", "");
  });

  test("library chat offers your overviews and the web, and counts the pages it cited", async ({ launcher, backendSimulator }) => {
    const saved = taxes();
    backendSimulator.overviews.seedSynced(saved);
    backendSimulator.chats.answerWith({
      text: "One figure is out of date.",
      citations: [{ overviewId: saved.id, title: saved.source.title, item: null }, GOV],
      sections: {
        intro: "One figure is out of date.",
        introSources: [],
        sections: [
          {
            heading: "Capital gains tax rates",
            paragraphs: ["It's been 18% since 30 October 2024."],
            numbered: [],
            bullets: [],
            sources: [
              { citation: { overviewId: saved.id, title: saved.source.title, item: null }, relation: "" },
              { citation: GOV, relation: "" },
            ],
          },
        ],
        takeaway: "",
      },
      stats: { overviews: 1, read: 1 },
      webPages: [GOV, BANK],
    });
    await launcher.launchExpectingLibrary(SIGNED_IN);
    const ask = await launcher.appShell.openAsk();

    await ask.answersFrom.open();
    await ask.answersFrom.verifyMenuReads(
      [
        "Your overviews + webYour overviews first, checked and filled in from the web",
        "Your overviews onlyJust what you’ve saved",
        "Web onlySearches the web about your question. Cites only the web.",
      ],
      "Anything not from your overviews says so. Your choice is kept for new chats.",
    );
    await ask.answersFrom.choose("both");
    await ask.answersFrom.verifyChooserReads("Your overviews + web", "Overviews + web");
    await ask.ask("Which tax figures are out of date?");

    await ask.answersFrom.verifyAskedWith(["Your overviews + web"]);
    await ask.answersFrom.verifyFoldedReads("Read 2 pages from the web");
    await ask.answersFrom.verifyOriginLabels(["Your overviews", "From the web"]);
    await ask.verifyStatsReads(0, "From 1 of your 1 overview and 1 web page");
    expect(backendSimulator.chats.questions().map((question) => question.answersFrom)).toEqual(["both"]);
  });
});
