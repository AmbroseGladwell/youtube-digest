import test from "node:test";
import assert from "node:assert/strict";
import {
  CURRENT_SCHEMA_VERSIONS,
  formatTimestamp,
  socialSource,
  transcriptBlocks,
  VideoId,
  youtubeTimestampUrl,
  youTubeSource,
  type Overview,
  type StoredArticleText,
  type TranscriptSegment,
} from "@overview/domain";
import { ARTICLE_TEXT_KEY, ARTICLE_TEXT_SOURCE, makeStoredArticleText, makeStoredTranscript } from "@overview/store-conformance";
import { INSTAGRAM_PHOTO_POST } from "../social/ScriptedSocialVendor.testHelper.js";
import { createTestApp, type TestApp } from "../testing/createTestApp.testHelper.js";
import { sampleLibrary, type SampleLibrary } from "../testing/sampleLibrary.testHelper.js";
import { storedOverview } from "../testing/storedRecords.testHelper.js";
import { makeAccount, type TestAccount } from "../testing/TestAccount.testHelper.js";
import { TranscriptPassagesRepository } from "../transcripts/TranscriptPassagesRepository.js";
import { connectMcpClient, seedLibrary, type McpClient } from "./McpClient.testHelper.js";
import { NOT_SEARCHED_NOTE } from "./searchTranscripts.js";
import { TRANSCRIPT_PAGE_CHARS } from "./transcriptPage.js";

interface Connected {
  testApp: TestApp;
  reader: TestAccount;
  library: SampleLibrary;
  client: McpClient;
}

const connected = async (): Promise<Connected> => {
  const testApp = await createTestApp();
  const reader = await makeAccount(testApp);
  const library = sampleLibrary();
  await seedLibrary(reader, library);
  return { testApp, reader, library, client: await connectMcpClient(testApp, reader) };
};

const note = (library: SampleLibrary, topic: string) => library.notes.find((sample) => sample.topic === topic)!.overview;

const keep = async (reader: TestAccount, videoId: string, segments: TranscriptSegment[]) => {
  const response = await reader.inject({
    method: "PUT",
    url: `/api/transcripts/${videoId}`,
    body: makeStoredTranscript({ videoId: VideoId.parse(videoId), segments }),
  });
  assert.equal(response.statusCode, 204);
};

const PHOTO_POST = socialSource(INSTAGRAM_PHOTO_POST);

const SENTENCE = "We kept on talking about training volume and how much rest a set needs between efforts.";
const TWO_HOURS_TEN = Array.from({ length: 130 * 3 }, (_, index) => ({
  text: index === 300 ? "Then the coach named Zatsiorsky as the source of it." : SENTENCE,
  startMs: index * 20_000,
  endMs: index * 20_000 + 18_000,
}));

test("search_transcripts finds a name only the transcript says, linked to its moment with the word in bold", async (t) => {
  const { testApp, reader, library, client } = await connected();
  t.after(() => testApp.close());
  const fitness = note(library, "fitness");
  await keep(reader, fitness.source.id!, [
    { text: "Add a set before you add weight.", startMs: 0, endMs: 3000 },
    { text: "Zatsiorsky wrote the book on it.", startMs: 65_000, endMs: 68_000 },
  ]);

  const { text, isError } = await client.callTool("search_transcripts", { query: "zatsiorsky" });

  assert.equal(isError, false);
  assert.match(text, /^1 saved overview\(s\) say it, most first\./);
  assert.ok(text.includes(`- **${fitness.source.title}**`));
  assert.ok(text.includes(`id ${fitness.id}`));
  assert.ok(text.includes(`[1:05](${youtubeTimestampUrl(fitness.source.url, 65_000)}): "**Zatsiorsky** wrote the book on it."`), text);
  assert.ok(text.endsWith(NOT_SEARCHED_NOTE));
});

test("search_transcripts says plainly when nothing said matches, and keeps to one overview when given its id", async (t) => {
  const { testApp, reader, library, client } = await connected();
  t.after(() => testApp.close());
  const [fitness, finance] = [note(library, "fitness"), note(library, "finance")];
  await keep(reader, fitness.source.id!, [{ text: "Compound interest, then compound lifts.", startMs: 0, endMs: 3000 }]);
  await keep(reader, finance.source.id!, [{ text: "Compound interest is the eighth wonder.", startMs: 0, endMs: 3000 }]);

  const nothing = await client.callTool("search_transcripts", { query: "quantum chromodynamics" });
  const one = await client.callTool("search_transcripts", { query: "compound interest", id: finance.id });

  assert.match(nothing.text, /^Nothing in the reader's transcripts says that\./);
  assert.match(one.text, /^1 saved overview\(s\) say it/);
  assert.ok(one.text.includes(`id ${finance.id}`));
  assert.ok(!one.text.includes(NOT_SEARCHED_NOTE));
});

const saveArticle = async (
  reader: TestAccount,
  overrides: Partial<Overview> = {},
  text: StoredArticleText | null = makeStoredArticleText(),
) => {
  const article = storedOverview({ source: ARTICLE_TEXT_SOURCE, ...overrides });
  assert.equal((await reader.inject({ method: "POST", url: "/api/overviews", body: article })).statusCode, 201);
  if (text !== null) {
    assert.equal((await reader.inject({ method: "PUT", url: `/api/transcripts/${ARTICLE_TEXT_KEY}`, body: text })).statusCode, 204);
  }
  return article;
};

test("search_transcripts finds words in an article's kept text, by its paragraph number", async (t) => {
  const { testApp, reader, client } = await connected();
  t.after(() => testApp.close());
  const article = await saveArticle(reader);

  const everywhere = await client.callTool("search_transcripts", { query: "county condition" });
  const within = await client.callTool("search_transcripts", { query: "spring", id: article.id });

  assert.equal(everywhere.isError, false);
  assert.ok(everywhere.text.includes(`- **${ARTICLE_TEXT_SOURCE.title}** (Example News · in 1 paragraph(s) of it · id ${article.id})`));
  assert.ok(everywhere.text.includes('  - paragraph 1: "The **county** offered half, on one **condition**."'), everywhere.text);
  assert.ok(within.text.includes('  - paragraph 2: "The town finds the rest by **spring**."'), within.text);
});

test("the app's own search still leaves an article's text out, though chat's keyword minutes read it (OV-432)", async (t) => {
  const { testApp, reader } = await connected();
  t.after(() => testApp.close());
  await saveArticle(reader);

  const found = await reader.inject({ method: "GET", url: "/api/search/transcripts?query=county" });
  const minutes = await new TranscriptPassagesRepository(testApp.sql).search(reader.accountId, "county condition", { limit: 8 });

  assert.equal(found.statusCode, 200, found.body);
  assert.deepEqual(found.json().matches, []);
  assert.deepEqual(
    minutes.map((hit) => hit.passage),
    [{ id: "p2", paragraph: 1, text: "The county offered half, on one condition." }],
  );
});

test("search_transcripts refuses a photo post's id, which keeps no transcript", async (t) => {
  const { testApp, reader, client } = await connected();
  t.after(() => testApp.close());
  const post = storedOverview({ source: PHOTO_POST });
  assert.equal((await reader.inject({ method: "POST", url: "/api/overviews", body: post })).statusCode, 201);

  const result = await client.callTool("search_transcripts", { query: "bridge", id: post.id });

  assert.equal(result.isError, true);
  assert.match(result.text, /Photo and text posts keep no transcript/);
});

test("get_transcript reads an article's kept text under its headings, each paragraph numbered, from any paragraph", async (t) => {
  const { testApp, reader, client } = await connected();
  t.after(() => testApp.close());
  const article = await saveArticle(reader);

  const whole = await client.callTool("get_transcript", { id: article.id });
  const fromTwo = await client.callTool("get_transcript", { id: article.id, paragraph: 2 });
  const past = await client.callTool("get_transcript", { id: article.id, paragraph: 3 });
  const timed = await client.callTool("get_transcript", { id: article.id, from: "1:00" });

  assert.equal(whole.isError, false);
  assert.equal(
    whole.text,
    [
      "Bridge repairs\nExample News\nhttps://news.example.com/bridge",
      "The reader's own copy of the page's text, each paragraph numbered: cite it as paragraph n.",
      "[0] The bridge has been closed since March.",
      "## [Who pays](https://news.example.com/bridge#who-pays)",
      "[1] The county offered half, on one condition.",
      "[2] • The town finds the rest by spring.",
    ].join("\n\n"),
  );
  assert.ok(fromTwo.text.includes("## [Who pays]"), "a part starting mid-section still names its heading");
  assert.ok(!fromTwo.text.includes("[1]"));
  assert.ok(fromTwo.text.endsWith("This part runs paragraphs 2–2 of 0–2."));
  assert.equal(past.isError, true);
  assert.match(past.text, /There is no paragraph 3: this page's paragraphs run 0–2\./);
  assert.equal(timed.isError, true);
});

test("get_transcript reads a long article in parts that carry on by cursor, reading no paragraph twice", async (t) => {
  const { testApp, reader, client } = await connected();
  t.after(() => testApp.close());
  const paragraphs = Array.from({ length: 400 }, (_, number) => ({ number, kind: "paragraph" as const, text: `${number}: ${SENTENCE}` }));
  const article = await saveArticle(
    reader,
    {},
    makeStoredArticleText({ sections: [{ heading: null, level: null, anchor: null, paragraphs }] }),
  );

  const parts: string[] = [];
  let cursor: string | undefined;
  do {
    const { text } = await client.callTool("get_transcript", { id: article.id, ...(cursor === undefined ? {} : { cursor }) });
    parts.push(text);
    cursor = /call again with cursor "(\d+)"/.exec(text)?.[1];
  } while (cursor !== undefined && parts.length < 20);

  assert.ok(parts.length > 1);
  const read = parts.flatMap((part) => [...part.matchAll(/^\[(\d+)\] /gm)].map((match) => Number(match[1])));
  assert.deepEqual(
    read,
    paragraphs.map((paragraph) => paragraph.number),
  );
});

test("get_transcript says plainly when an older article or recipe page kept no text", async (t) => {
  const { testApp, reader, client } = await connected();
  t.after(() => testApp.close());
  const article = await saveArticle(reader, {}, null);

  const result = await client.callTool("get_transcript", { id: article.id });

  assert.equal(result.isError, true);
  assert.match(result.text, /No text is kept for this article: overviews made before 30 November 2026 kept none\./);
});

test("get_transcript reads a source over two hours in parts that fit, each saying where it runs and how to carry on", async (t) => {
  const { testApp, reader, library, client } = await connected();
  t.after(() => testApp.close());
  const fitness = note(library, "fitness");
  await keep(reader, fitness.source.id!, TWO_HOURS_TEN);

  const parts: string[] = [];
  let cursor: string | undefined;
  do {
    const { text, isError } = await client.callTool("get_transcript", { id: fitness.id, ...(cursor === undefined ? {} : { cursor }) });
    assert.equal(isError, false);
    assert.ok(text.length < TRANSCRIPT_PAGE_CHARS + 2_000, `a part of ${text.length} characters`);
    parts.push(text);
    cursor = /call again with cursor "(\d+)"/.exec(text)?.[1];
  } while (cursor !== undefined && parts.length < 20);

  assert.ok(parts.length > 1);
  assert.match(parts[0]!, /This part runs 0:00–[\d:]+ of 2:09:58\./);
  assert.match(parts.at(-1)!, /This part runs \d+:\d+:\d+–2:09:58 of 2:09:58\.$/);
  const paragraphs = parts.flatMap((part) => [...part.matchAll(/^(\d+:\d+(?::\d+)?)\t/gm)].map((match) => match[1]));
  assert.equal(new Set(paragraphs).size, paragraphs.length, "no paragraph is read twice");
  assert.deepEqual(
    paragraphs,
    transcriptBlocks(TWO_HOURS_TEN).map((block) => formatTimestamp(block.startMs)),
  );
});

test("get_transcript reads from a time, where search_transcripts found the moment", async (t) => {
  const { testApp, reader, library, client } = await connected();
  t.after(() => testApp.close());
  const fitness = note(library, "fitness");
  await keep(reader, fitness.source.id!, TWO_HOURS_TEN);

  const found = await client.callTool("search_transcripts", { query: "Zatsiorsky", id: fitness.id });
  const moment = /\[(\d+:\d+:\d+)\]/.exec(found.text)?.[1];
  const { text } = await client.callTool("get_transcript", { id: fitness.id, from: moment });

  assert.equal(moment, "1:40:00");
  assert.match(text, /\n1:40:00\tThen the coach named Zatsiorsky/);
  assert.match(text, /This part runs 1:40:00–/);
});

test("get_transcript refuses a time past the end, and a time with a cursor", async (t) => {
  const { testApp, reader, library, client } = await connected();
  t.after(() => testApp.close());
  const fitness = note(library, "fitness");
  await keep(reader, fitness.source.id!, [{ text: "Add a set before you add weight.", startMs: 0, endMs: 3000 }]);

  const past = await client.callTool("get_transcript", { id: fitness.id, from: "10:00" });
  const both = await client.callTool("get_transcript", { id: fitness.id, from: "0:00", cursor: "1" });

  assert.equal(past.isError, true);
  assert.match(past.text, /Nothing is said after 0:03/);
  assert.equal(both.isError, true);
});

test("search_transcripts leaves out an item saved without an overview, as every tool does", async (t) => {
  const { testApp, reader, client } = await connected();
  t.after(() => testApp.close());
  const transcript = makeStoredTranscript({
    videoId: VideoId.parse("savedOnly01"),
    segments: [{ text: "Only the saved one mentions Zatsiorsky.", startMs: 0, endMs: 3000 }],
  });
  const source = youTubeSource(transcript.video!);
  const capture = {
    id: "5c9e1a2b-3d4f-4a6b-8c7d-9e0f1a2b3c4d",
    sourceKey: source.id,
    url: source.url,
    keptAt: "2026-11-24T09:00:00.000Z",
    keptFrom: "phone",
    captureReason: null,
    stage: "saved",
    source,
    savedAt: "2026-11-24T09:00:00.000Z",
    schemaVersion: CURRENT_SCHEMA_VERSIONS.capture,
    updatedAt: "2026-11-24T09:00:00.000Z",
  };
  assert.equal((await reader.inject({ method: "POST", url: "/api/captures", body: capture })).statusCode, 201);
  assert.equal((await reader.inject({ method: "PUT", url: `/api/transcripts/${transcript.videoId}`, body: transcript })).statusCode, 204);

  const found = await client.callTool("search_transcripts", { query: "Zatsiorsky" });

  assert.match(found.text, /^Nothing in the reader's transcripts says that\./);
});
