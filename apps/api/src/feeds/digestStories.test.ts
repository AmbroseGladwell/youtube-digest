import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { digestStories } from "./digestStories.js";

const words = (count: number, seed: string) => Array.from({ length: count }, (_, i) => `${seed}${i}`).join(" ");
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

// The shape of a daily issue page: each story an article, its headline a link, its blurb after.
const articleIssue = (stories: number) =>
  `<html><body><nav><a href="https://daily.example/subscribe">Subscribe to the newsletter today</a></nav>
  <article><a href="https://ads.example/x?utm_source=n"><h3>Manage your whole team better (Sponsor)</h3></a><div>${words(40, "ad")}</div></article>
  ${range(stories)
    .map(
      (i) =>
        `<article><a href="https://site${i}.example/post-${i}?utm_source=newsletter&id=${i}"><h3>Story number ${i} headline (${i + 2} minute read)</h3></a><div>${words(45, `b${i}x`)}</div></article>`,
    )
    .join("\n")}
  <footer><a href="https://daily.example/advertise">Advertise with us here today</a></footer></body></html>`;

// A beehiiv-style issue: an emoji before each linked headline, and links inside the blurb too.
const headedIssue = (stories: number) =>
  range(stories)
    .map(
      (i) =>
        `<h6>SECTION</h6><h4>⚛️ <a href="https://source${i}.example/a"><span><b>Lab ${i} ships a new thing</b></span></a></h4><p>${words(30, `c${i}x`)} <a href="https://other${i}.example/">released</a> ${words(25, `d${i}x`)}</p>`,
    )
    .join("");

// A weekly whose every story goes through its own redirect.
const redirectIssue = (stories: number) =>
  range(stories)
    .map(
      (i) =>
        `<table><tr><td><a href="https://weekly.example/link/${1000 + i}/rss">A mammoth tour of tool ${i}</a> — ${words(35, `e${i}x`)}</td></tr></table>`,
    )
    .join("");

const essay = `<p>${words(80, "intro")}</p>${range(30)
  .map((i) => `<p>${words(40, `p${i}x`)} as <a href="https://cited${i}.example/">this study found</a> ${words(30, `q${i}x`)}</p>`)
  .join("")}`;

describe("digestStories", () => {
  it("splits an issue page into its linked stories, leaving out sponsors, the page's own links and tracking", () => {
    const digest = digestStories(articleIssue(9), "https://daily.example/tech/2026-11-27");

    assert.equal(digest?.sponsors, 1);
    assert.equal(digest?.stories.length, 9);
    assert.deepEqual(digest?.stories[0], {
      url: "https://site0.example/post-0?id=0",
      title: "Story number 0 headline",
      blurb: words(45, "b0x"),
    });
  });

  it("finds a headline link after an emoji, and keeps links inside a blurb as part of it", () => {
    const digest = digestStories(headedIssue(7), "https://letter.example/p/issue");

    assert.deepEqual(
      digest?.stories.map(({ url }) => url),
      range(7).map((i) => `https://source${i}.example/a`),
    );
    assert.match(digest?.stories[0]?.blurb ?? "", /released/);
  });

  it("takes a weekly's own redirect links as its stories", () => {
    assert.equal(
      digestStories(redirectIssue(8), "https://weekly.example/issues/626")?.stories[3]?.url,
      "https://weekly.example/link/1003/rss",
    );
  });

  it("leaves an essay whole, however many links it cites", () => {
    assert.equal(digestStories(essay, "https://blog.example/post"), null);
  });

  it("leaves an issue whole below six stories, and a bare list of links whose items are too short to be stories", () => {
    assert.equal(digestStories(articleIssue(5), "https://daily.example/tech/1"), null);
    const links = range(20)
      .map((i) => `<li><a href="https://palette${i}.example/">A colour palette site ${i}</a></li>`)
      .join("");
    assert.equal(digestStories(`<ul>${links}</ul>`, "https://blog.example/links"), null);
  });
});
