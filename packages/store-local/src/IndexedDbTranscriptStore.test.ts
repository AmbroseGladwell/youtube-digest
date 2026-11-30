import assert from "node:assert/strict";
import test from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { defineTranscriptStoreConformanceSuite, makeStoredArticleText } from "@overview/store-conformance";
import { IndexedDbTranscriptStore } from "./IndexedDbTranscriptStore.js";
import { openLocalDatabase } from "./openLocalDatabase.js";

const openStore = async () => new IndexedDbTranscriptStore(await openLocalDatabase({ indexedDB: new IDBFactory() }));

defineTranscriptStoreConformanceSuite("IndexedDbTranscriptStore", openStore);

test("an article's text reads back as itself, and never as a timed transcript", async () => {
  const store = await openStore();
  const text = makeStoredArticleText();

  await store.saveArticleText(text);

  assert.deepEqual(await store.getArticleText(text.videoId), text);
  assert.equal(await store.getTranscript(text.videoId), null);
});

test("an article's text goes with deleteTranscript, as a transcript does", async () => {
  const store = await openStore();
  const text = makeStoredArticleText();
  await store.saveArticleText(text);

  await store.deleteTranscript(text.videoId);

  assert.equal(await store.getArticleText(text.videoId), null);
});
