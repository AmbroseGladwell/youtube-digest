import test from "node:test";
import assert from "node:assert/strict";
import { WebPages, withoutTracking } from "./webPages.js";

test("a cited page is kept only when the search returned it, matched without its query, and named by the search or its host", () => {
  const pages = new WebPages();
  pages.add("https://www.gov.uk/capital-gains-tax/rates?utm_source=openai");
  pages.add("https://pubmed.ncbi.nlm.nih.gov/123/");
  pages.name("https://www.gov.uk/capital-gains-tax/rates", "Capital Gains Tax: rates");

  assert.deepEqual(
    pages.citationsOf([
      "https://www.gov.uk/capital-gains-tax/rates?utm_source=openai",
      "https://pubmed.ncbi.nlm.nih.gov/123",
      "https://made.up/page",
      "p12",
      "https://www.gov.uk/capital-gains-tax/rates",
    ]),
    [
      { url: "https://www.gov.uk/capital-gains-tax/rates", title: "Capital Gains Tax: rates" },
      { url: "https://pubmed.ncbi.nlm.nih.gov/123/", title: "pubmed.ncbi.nlm.nih.gov" },
    ],
  );
  assert.equal(pages.size, 2);
});

test("a page returned twice is read once, and an address that isn't a web page is never kept", () => {
  const pages = new WebPages();

  assert.deepEqual(pages.add("https://example.com/a?utm_medium=x&id=2"), { url: "https://example.com/a?id=2", title: "example.com" });
  assert.equal(pages.add("https://example.com/a/"), null);
  assert.equal(pages.add("javascript:alert(1)"), null);
  assert.equal(withoutTracking("not a url"), null);
});

test("the reader's message keeps how many pages were read and the first twelve, in the order they came (design 315f)", () => {
  const pages = new WebPages();
  assert.deepEqual(pages.kept(), {});

  for (let page = 1; page <= 30; page += 1) {
    pages.add(`https://example.com/${page}`);
  }

  const kept = pages.kept();
  assert.equal(kept.webPagesRead, 30);
  assert.deepEqual(
    kept.webPages?.map((page) => page.url),
    Array.from({ length: 12 }, (_, at) => `https://example.com/${at + 1}`),
  );
});
