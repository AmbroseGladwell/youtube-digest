import { describe, expect, it } from "vitest";
import { domainOf, pageTitleOf, webProgressOf, withPagesRead } from "./webProgress.js";

const GOV = { url: "https://www.gov.uk/capital-gains-tax/rates", title: "Capital Gains Tax rates" };
const BANK = { url: "https://www.bankofengland.co.uk/monetary-policy", title: "www.bankofengland.co.uk" };

describe("webProgress", () => {
  it("searches only when the web is chosen", () => {
    expect(webProgressOf("source")).toBeNull();
    expect(webProgressOf("both")).toEqual({ pages: [] });
    expect(webProgressOf("web")).toEqual({ pages: [] });
  });

  it("adds each page once, in the order the search returned them", () => {
    const first = withPagesRead({ pages: [] }, [GOV, BANK, GOV]);
    expect(withPagesRead(first, [BANK, { ...GOV, url: "https://www.gov.uk/isa" }]).pages.map((page) => page.url)).toEqual([
      GOV.url,
      BANK.url,
      "https://www.gov.uk/isa",
    ]);
  });

  it("names a page by its domain without www", () => {
    expect(domainOf(GOV.url)).toBe("gov.uk");
    expect(domainOf("not a url")).toBe("not a url");
  });

  it("shows the domain alone when the title only repeats the host", () => {
    expect(pageTitleOf(GOV)).toBe("Capital Gains Tax rates");
    expect(pageTitleOf(BANK)).toBeNull();
  });
});
