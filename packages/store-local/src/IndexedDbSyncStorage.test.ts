import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import {
  makeFollowedFeed,
  makeFollowedPlaylist,
  makeOverview,
  makeProject,
  makeArticleTextOverview,
  makeQueuedCapture,
  makeStoredArticleText,
  makeStoredTranscript,
} from "@overview/store-conformance";
import {
  CURRENT_SCHEMA_VERSIONS,
  DEFAULT_SETTINGS,
  OVERVIEW_CORPUS,
  OverviewId,
  projectMemberId,
  TopicId,
  VideoId,
  type RecordChange,
  youTubeSource,
} from "@overview/domain";
import { IndexedDbCaptureQueueStore } from "./IndexedDbCaptureQueueStore.js";
import { IndexedDbCaptureStore } from "./IndexedDbCaptureStore.js";
import { IndexedDbFollowedFeedStore } from "./IndexedDbFollowedFeedStore.js";
import { IndexedDbFollowedPlaylistStore } from "./IndexedDbFollowedPlaylistStore.js";
import { IndexedDbOverviewStore } from "./IndexedDbOverviewStore.js";
import { IndexedDbProjectStore } from "./IndexedDbProjectStore.js";
import { IndexedDbSettingsStore } from "./IndexedDbSettingsStore.js";
import { IndexedDbSyncStorage } from "./IndexedDbSyncStorage.js";
import { IndexedDbTranscriptStore } from "./IndexedDbTranscriptStore.js";
import {
  CAPTURES_STORE,
  OUTBOX_STORE,
  OVERVIEWS_STORE,
  OVERVIEW_STATES_STORE,
  SETTINGS_KEY,
  SETTINGS_STORE,
  SYNC_CURSOR_KEY,
  SYNC_META_STORE,
  SYNC_REVISIONS_STORE,
  TOPICS_STORE,
  TRANSCRIPTS_STORE,
} from "./localDatabaseSchema.js";
import { markEnrolled, openEnrolledDatabase, openTestDatabase, putRaw, readOutbox, readRaw } from "./enrolledDatabase.testHelper.js";

const NOW = new Date("2026-09-26T12:00:00.000Z");
const now = () => NOW;

const change = (overrides: Partial<RecordChange> & Pick<RecordChange, "kind" | "id">): RecordChange => ({
  schemaVersion: CURRENT_SCHEMA_VERSIONS[overrides.kind],
  rev: 1,
  seq: 1,
  updatedAt: "2026-09-26T11:00:00.000Z",
  deleted: false,
  ...overrides,
});

const recordsPending = async (storage: IndexedDbSyncStorage) =>
  (await storage.listPending()).filter((entry) => entry.kind !== "transcript");

const corpusAt = (version: number) => OVERVIEW_CORPUS.get(version) as Record<string, unknown>;

test("a fresh library is not enrolled, has no cursor and nothing pending", async () => {
  const storage = new IndexedDbSyncStorage(await openTestDatabase(), { now });
  assert.equal(await storage.isEnrolled(), false);
  assert.equal(await storage.cursor(), 0);
  assert.deepEqual(await storage.listPending(), []);
});

test("enrolling journals every record the library holds, at this client's version, and turns journaling on", async () => {
  const db = await openTestDatabase();
  const overviews = new IndexedDbOverviewStore(db);
  const settings = new IndexedDbSettingsStore(db);
  const overview = makeOverview();
  await overviews.saveOverview(overview);
  await overviews.setOverviewState(overview.id, { read: true });
  const topic = await overviews.createTopic({ name: "Finance" });
  await settings.update({ readerContext: "A cook." });
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  assert.equal(await storage.isEnrolled(), true);
  const pending = await storage.listPending();
  const byKind = Object.fromEntries(pending.map((entry) => [entry.kind, entry]));
  assert.deepEqual(Object.keys(byKind).sort(), ["overview", "overviewState", "settings", "topic"]);
  assert.deepEqual(byKind.overview?.change, { op: "replace", record: await readRaw(db, OVERVIEWS_STORE, overview.id) });
  assert.deepEqual(byKind.topic?.change, { op: "replace", record: await readRaw(db, TOPICS_STORE, topic.id) });
  assert.deepEqual(byKind.overviewState?.change, { op: "state", patch: { read: true, favourite: false, userTags: [] } });
  assert.deepEqual(byKind.settings?.change, {
    op: "settings",
    patch: { ...DEFAULT_SETTINGS, readerContext: "A cook." },
  });

  await overviews.setOverviewState(overview.id, { favourite: true });
  assert.equal((await storage.listPending()).length, 5);
});

test("enrolling migrates an old record to this client's version and dates it by its own creation", async () => {
  const db = await openTestDatabase();
  const old = corpusAt(1);
  await putRaw(db, OVERVIEWS_STORE, old);
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  const [entry] = await storage.listPending();
  assert.equal(entry?.updatedAt, old.savedAt);
  const record = (entry!.change as { record: Record<string, unknown> }).record;
  assert.equal(record.schemaVersion, CURRENT_SCHEMA_VERSIONS.overview);
  assert.equal(record.updatedAt, old.savedAt);
  assert.equal(record.chapters, null);
});

test("enrolling leaves out what this client cannot read, rather than pushing a record it cannot vouch for", async () => {
  const db = await openTestDatabase();
  await putRaw(db, OVERVIEWS_STORE, { ...corpusAt(1), schemaVersion: CURRENT_SCHEMA_VERSIONS.overview + 1 });
  await putRaw(db, OVERVIEW_STATES_STORE, { overviewId: "state-only" });
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  const pending = await storage.listPending();
  assert.deepEqual(
    pending.map((entry) => entry.kind),
    ["overviewState"],
  );
  assert.equal(pending[0]?.updatedAt, NOW.toISOString());
});

test("enrolling twice journals the library once", async () => {
  const db = await openTestDatabase();
  await new IndexedDbOverviewStore(db).saveOverview(makeOverview());
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();
  await storage.enrol();

  assert.equal((await storage.listPending()).length, 1);
});

test("acknowledging a write removes it and remembers the revision the server gave the record", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  await storage.enrol();
  const store = new IndexedDbOverviewStore(db);
  const overview = makeOverview();
  await store.saveOverview(overview);
  const [entry] = await recordsPending(storage);

  await storage.acknowledge(entry!.key, { rev: 3 });

  assert.deepEqual(await recordsPending(storage), []);
  assert.equal(await storage.revisionOf("overview", overview.id), 3);
});

test("acknowledging a delete forgets the revision, so a recreation starts clean", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  await storage.enrol();
  await putRaw(db, SYNC_REVISIONS_STORE, { kind: "overview", id: "a", rev: 4 });
  await putRaw(db, OUTBOX_STORE, { kind: "overview", id: "a", updatedAt: NOW.toISOString(), change: { op: "delete" }, stuck: null });
  const [entry] = await storage.listPending();

  await storage.acknowledge(entry!.key, { tombstoned: true });

  assert.equal(await storage.revisionOf("overview", "a"), null);
});

test("parking a write keeps it, marked with why, and leaves the others pending", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  await storage.enrol();
  const store = new IndexedDbOverviewStore(db);
  await store.saveOverview(makeOverview());
  await store.saveOverview(makeOverview());
  const [first] = await recordsPending(storage);

  await storage.park(first!.key, { code: "invalid_request", message: "no" });

  const pending = await recordsPending(storage);
  assert.equal(pending.length, 2);
  assert.deepEqual(pending[0]?.stuck, { code: "invalid_request", message: "no" });
  assert.equal(pending[1]?.stuck, null);
});

test("applying a page writes each record raw with its stamps, remembers its revision, and moves the cursor", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const overview = makeOverview();
  const { id: _id, ...topicBody } = { id: randomUUID(), name: "Finance", description: null, createdAt: "2026-09-01T00:00:00.000Z" };

  await storage.applyChanges(
    [
      change({ kind: "overview", id: overview.id, rev: 2, seq: 7, body: overview }),
      change({
        kind: "overviewState",
        id: overview.id,
        rev: 1,
        seq: 8,
        body: { overviewId: overview.id, read: true, favourite: false, userTags: [] },
      }),
      change({ kind: "topic", id: "topic-1", rev: 1, seq: 9, body: topicBody }),
      change({ kind: "settings", id: "settings", rev: 5, seq: 10, body: { ...DEFAULT_SETTINGS, readerContext: "Theirs" } }),
    ],
    10,
  );

  const stored = await readRaw(db, OVERVIEWS_STORE, overview.id);
  assert.deepEqual(stored, { ...overview, schemaVersion: CURRENT_SCHEMA_VERSIONS.overview, updatedAt: "2026-09-26T11:00:00.000Z" });
  assert.equal((await readRaw(db, TOPICS_STORE, "topic-1")).name, "Finance");
  assert.equal((await readRaw(db, SETTINGS_STORE, SETTINGS_KEY)).readerContext, "Theirs");
  assert.equal(await storage.revisionOf("overview", overview.id), 2);
  assert.equal(await storage.revisionOf("settings", "settings"), 5);
  assert.equal(await storage.cursor(), 10);
  assert.deepEqual(await new IndexedDbOverviewStore(db).getOverview(overview.id), overview);
  assert.equal((await new IndexedDbOverviewStore(db).getOverviewState(overview.id)).read, true);
});

test("a tombstone removes the record, its state, and its revision", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const overview = makeOverview();
  const store = new IndexedDbOverviewStore(db);
  await store.saveOverview(overview);
  await store.setOverviewState(overview.id, { read: true });
  await putRaw(db, SYNC_REVISIONS_STORE, { kind: "overview", id: overview.id, rev: 1 });

  await storage.applyChanges([change({ kind: "overview", id: overview.id, rev: 2, seq: 3, updatedAt: null, deleted: true })], 3);

  assert.equal(await store.getOverview(overview.id), null);
  assert.equal(await readRaw(db, OVERVIEW_STATES_STORE, overview.id), undefined);
  assert.equal(await storage.revisionOf("overview", overview.id), null);
});

test("a pulled record with a pending local write to it shows the local write on top until it is pushed", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  await storage.enrol();
  const store = new IndexedDbOverviewStore(db);
  const overview = makeOverview();
  await store.saveOverview(overview);
  await store.setOverviewState(overview.id, { read: true });
  for (const entry of await storage.listPending()) {
    if (entry.kind === "overview") {
      await storage.acknowledge(entry.key, { rev: 1 });
    }
  }

  await storage.applyChanges(
    [
      change({
        kind: "overviewState",
        id: overview.id,
        rev: 1,
        seq: 2,
        body: { overviewId: overview.id, read: false, favourite: true, userTags: [] },
      }),
    ],
    2,
  );

  assert.deepEqual(await store.getOverviewState(overview.id), {
    overviewId: overview.id,
    read: true,
    favourite: true,
    userTags: [],
    asked: [],
  });
});

test("a parked write is not put back on top of what the server holds", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  await storage.enrol();
  const store = new IndexedDbOverviewStore(db);
  const overviewId = OverviewId.parse(randomUUID());
  await store.setOverviewState(overviewId, { read: true });
  const [entry] = await storage.listPending();
  await storage.park(entry!.key, { code: "record_newer_than_client", message: "no" });

  await storage.applyChanges(
    [change({ kind: "overviewState", id: overviewId, body: { overviewId, read: false, favourite: false, userTags: [] } })],
    1,
  );

  assert.equal((await store.getOverviewState(overviewId)).read, false);
});

test("a record this device is about to delete is not brought back by a pull", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  await storage.enrol();
  const store = new IndexedDbOverviewStore(db);
  const overview = makeOverview();
  await store.saveOverview(overview);
  await store.deleteOverview(overview.id);

  await storage.applyChanges([change({ kind: "overview", id: overview.id, body: overview })], 1);

  assert.equal(await store.getOverview(overview.id), null);
});

test("leaving keeps every record and drops the bookkeeping", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const store = new IndexedDbOverviewStore(db);
  const overview = makeOverview();
  await store.saveOverview(overview);
  await storage.enrol();
  await storage.applyChanges([], 9);

  await storage.leave();

  assert.equal(await storage.isEnrolled(), false);
  assert.equal(await storage.cursor(), 0);
  assert.deepEqual(await storage.listPending(), []);
  assert.deepEqual(await store.getOverview(overview.id), overview);
  await store.setOverviewState(overview.id, { read: true });
  assert.deepEqual(await readOutbox(db), []);
});

test("journal listeners hear a notification once per journaled write", async () => {
  const storage = new IndexedDbSyncStorage(await openTestDatabase(), { now });
  const heard: number[] = [];
  const stop = storage.onJournaled(() => heard.push(1));

  storage.notifyJournaled();
  stop();
  storage.notifyJournaled();

  assert.equal(heard.length, 1);
});

const transcriptEntry = (videoId: string, fetchedAt: string, overviewId: string) => ({
  kind: "transcript",
  id: videoId,
  updatedAt: fetchedAt,
  change: { op: "transcript", overviewId },
});

test("enrolling journals the transcript behind each note, by its video, without copying the segments", async () => {
  const db = await openTestDatabase();
  const transcript = makeStoredTranscript();
  await putRaw(db, TRANSCRIPTS_STORE, transcript);
  const note = makeOverview({ source: youTubeSource(transcript.video!) });
  await new IndexedDbOverviewStore(db).saveOverview(note);
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  const entry = (await storage.listPending()).find((pending) => pending.kind === "transcript");
  assert.deepEqual(
    { kind: entry?.kind, id: entry?.id, updatedAt: entry?.updatedAt, change: entry?.change },
    transcriptEntry(transcript.videoId, transcript.fetchedAt, note.id),
  );
});

test("enrolling leaves on this device a transcript kept only because its video was open", async () => {
  const db = await openTestDatabase();
  await putRaw(db, TRANSCRIPTS_STORE, makeStoredTranscript({ videoId: VideoId.parse("only-watched") }));
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  assert.deepEqual(await storage.listPending(), []);
});

test("a library enrolled before transcripts were synced journals its notes' transcripts once, and nothing else again", async () => {
  const db = await openTestDatabase();
  const transcript = makeStoredTranscript();
  await putRaw(db, TRANSCRIPTS_STORE, transcript);
  await new IndexedDbOverviewStore(db).saveOverview(makeOverview({ source: youTubeSource(transcript.video!) }));
  await markEnrolled(db);
  const storage = new IndexedDbSyncStorage(db, { now });

  assert.equal(await storage.isEnrolled(), false);
  await storage.enrol();
  await storage.enrol();

  assert.equal(await storage.isEnrolled(), true);
  assert.deepEqual(
    (await storage.listPending()).map((entry) => [entry.kind, entry.id]),
    [["transcript", transcript.videoId]],
  );
});

test("the transcript backfill skips a video whose transcript is already waiting to be sent", async () => {
  const db = await openEnrolledDatabase();
  const transcript = makeStoredTranscript();
  await putRaw(db, TRANSCRIPTS_STORE, transcript);
  await new IndexedDbOverviewStore(db).saveOverview(makeOverview({ source: youTubeSource(transcript.video!) }));
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  const transcripts = (await storage.listPending()).filter((entry) => entry.kind === "transcript");
  assert.equal(transcripts.length, 1);
});

test("enrolling leaves out a transcript this client cannot read", async () => {
  const db = await openTestDatabase();
  await putRaw(db, TRANSCRIPTS_STORE, { videoId: "example", segments: "not a list" });
  await new IndexedDbOverviewStore(db).saveOverview(makeOverview());
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  assert.deepEqual(
    (await storage.listPending()).filter((entry) => entry.kind === "transcript"),
    [],
  );
});

test("saving a note on an enrolled library journals its video's transcript alongside it, and says so once", async () => {
  const db = await openEnrolledDatabase();
  let heard = 0;
  const overviews = new IndexedDbOverviewStore(db, { onJournaled: () => (heard += 1) });
  const overview = makeOverview();

  await overviews.saveOverview(overview);

  assert.deepEqual(
    (await readOutbox(db)).map((entry) => [entry.kind, entry.id, entry.change.op]),
    [
      ["overview", overview.id, "replace"],
      ["transcript", overview.source.id, "transcript"],
    ],
  );
  assert.deepEqual((await readOutbox(db)).find((entry) => entry.kind === "transcript")?.change, {
    op: "transcript",
    overviewId: overview.id,
  });
  assert.equal(heard, 1);
});

test("saving a note whose video has no id journals no transcript", async () => {
  const db = await openEnrolledDatabase();
  const overview = makeOverview({ source: { ...makeOverview().source, id: null } });

  await new IndexedDbOverviewStore(db).saveOverview(overview);

  assert.deepEqual(
    (await readOutbox(db)).map((entry) => entry.kind),
    ["overview"],
  );
});

test("saving a transcript journals nothing: only a note sends one to the account", async () => {
  const db = await openEnrolledDatabase();

  await new IndexedDbTranscriptStore(db).saveTranscript(makeStoredTranscript());

  assert.deepEqual(await readOutbox(db), []);
});

test("a transcript kept from the server reads back, and is not journaled to be sent back to it", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const transcript = makeStoredTranscript({ videoId: VideoId.parse("from-the-server") });

  await storage.keepTranscript(transcript);

  assert.deepEqual(await new IndexedDbTranscriptStore(db).getTranscript(transcript.videoId), transcript);
  assert.deepEqual(await readOutbox(db), []);
});

test("acknowledging a sent transcript removes it and remembers no revision", async () => {
  const db = await openEnrolledDatabase();
  const transcript = makeStoredTranscript();
  await new IndexedDbTranscriptStore(db).saveTranscript(transcript);
  await new IndexedDbOverviewStore(db).saveOverview(makeOverview({ source: youTubeSource(transcript.video!) }));
  const storage = new IndexedDbSyncStorage(db, { now });
  const entry = (await storage.listPending()).find((pending) => pending.kind === "transcript");

  await storage.acknowledge(entry!.key, { sent: true });

  assert.deepEqual(
    (await storage.listPending()).map((pending) => pending.kind),
    ["overview"],
  );
  assert.equal(await storage.revisionOf("transcript", transcript.videoId), null);
});

test("a transcript is pushed while a note uses its video, and not once that note is deleted", async () => {
  const db = await openEnrolledDatabase();
  const transcript = makeStoredTranscript();
  await new IndexedDbTranscriptStore(db).saveTranscript(transcript);
  const overviews = new IndexedDbOverviewStore(db);
  const overview = makeOverview({ source: youTubeSource(transcript.video!) });
  await overviews.saveOverview(overview);
  const storage = new IndexedDbSyncStorage(db, { now });

  assert.deepEqual(await storage.transcriptToPush(transcript.videoId), transcript);
  await overviews.deleteOverview(overview.id);
  assert.equal(await storage.transcriptToPush(transcript.videoId), null);
});

test("an article's text is pushed with its note, and not once that note is deleted", async () => {
  const db = await openEnrolledDatabase();
  const text = makeStoredArticleText();
  await new IndexedDbTranscriptStore(db).saveArticleText(text);
  const overviews = new IndexedDbOverviewStore(db);
  const overview = makeArticleTextOverview();
  await overviews.saveOverview(overview);
  const storage = new IndexedDbSyncStorage(db, { now });

  assert.ok((await storage.listPending()).some((pending) => pending.kind === "transcript"));
  assert.deepEqual(await storage.transcriptToPush(text.videoId), text);
  await overviews.deleteOverview(overview.id);
  assert.equal(await storage.transcriptToPush(text.videoId), null);
});

test("an article's text kept from the server reads back as article text", async () => {
  const db = await openEnrolledDatabase();
  const text = makeStoredArticleText();

  await new IndexedDbSyncStorage(db, { now }).keepTranscript(text);

  assert.deepEqual(await new IndexedDbTranscriptStore(db).getArticleText(text.videoId), text);
  assert.deepEqual(await readOutbox(db), []);
});

test("enrolling journals the playlists this library follows", async () => {
  const db = await openTestDatabase();
  await new IndexedDbFollowedPlaylistStore(db).saveFollowed(makeFollowedPlaylist());
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  const [entry] = await recordsPending(storage);
  assert.equal(entry?.kind, "followedPlaylist");
  assert.equal(entry?.id, "PLpsychology");
  assert.equal(entry?.change.op, "replace");
});

test("a pulled playlist is followed on this device too", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const playlist = makeFollowedPlaylist();

  await storage.applyChanges([change({ kind: "followedPlaylist", id: playlist.id, body: { ...playlist } })], 4);

  assert.deepEqual(await new IndexedDbFollowedPlaylistStore(db).listFollowed(), [playlist]);
});

test("another device unfollowing takes this device's check and waiting videos with it, and leaves what needs attention", async () => {
  const db = await openEnrolledDatabase();
  const followed = new IndexedDbFollowedPlaylistStore(db);
  const queue = new IndexedDbCaptureQueueStore(db, new IndexedDbCaptureStore(db));
  const playlist = makeFollowedPlaylist();
  await followed.saveCheck({ playlistId: playlist.id, seenVideoIds: [], checkedAt: playlist.followedAt });
  await queue.enqueue([
    makeQueuedCapture({ videoId: VideoId.parse("waiting") }),
    makeQueuedCapture({ videoId: VideoId.parse("failed"), status: "failed", problem: "noCaptions" }),
  ]);

  await new IndexedDbSyncStorage(db, { now }).applyChanges([change({ kind: "followedPlaylist", id: playlist.id, deleted: true })], 5);

  assert.equal(await followed.getCheck(playlist.id), null);
  assert.deepEqual(
    (await queue.listQueue()).map((queued) => queued.videoId),
    ["failed"],
  );
});

test("a pulled feed is followed on this device too, and enrolling journals one followed before", async () => {
  const pulledInto = await openEnrolledDatabase();
  const feed = makeFollowedFeed();
  await new IndexedDbSyncStorage(pulledInto, { now }).applyChanges([change({ kind: "followedFeed", id: feed.id, body: { ...feed } })], 4);
  const enrolling = await openTestDatabase();
  await new IndexedDbFollowedFeedStore(enrolling).saveFollowed(feed);
  const storage = new IndexedDbSyncStorage(enrolling, { now });

  await storage.enrol();

  assert.deepEqual(await new IndexedDbFollowedFeedStore(pulledInto).listFollowed(), [feed]);
  assert.deepEqual(
    (await recordsPending(storage)).map(({ kind, id, change: { op } }) => [kind, id, op]),
    [["followedFeed", feed.id, "replace"]],
  );
});

test("another device unfollowing a feed takes this device's check and the feed's waiting entries with it", async () => {
  const db = await openEnrolledDatabase();
  const followed = new IndexedDbFollowedFeedStore(db);
  const feed = makeFollowedFeed();
  const kept = (id: string, overrides: Record<string, unknown>) => ({
    id,
    sourceKey: id,
    url: `https://blog.example/${id}`,
    keptAt: feed.followedAt,
    keptFrom: "feed",
    captureReason: null,
    stage: "kept",
    source: null,
    waitingFor: "turn",
    resumesAt: null,
    fromFeed: { id: feed.id, kind: feed.kind, title: feed.title },
    schemaVersion: CURRENT_SCHEMA_VERSIONS.capture,
    ...overrides,
  });
  const waiting = randomUUID();
  const failed = randomUUID();
  const elsewhere = randomUUID();
  await followed.saveCheck({ feedId: feed.id, seenEntryIds: ["a"], checkedAt: feed.followedAt });
  await putRaw(db, CAPTURES_STORE, kept(waiting, {}));
  await putRaw(db, CAPTURES_STORE, kept(failed, { queueStatus: "failed", problem: "noCaptions" }));
  await putRaw(db, CAPTURES_STORE, kept(elsewhere, { keptFrom: "web", fromFeed: null }));

  await new IndexedDbSyncStorage(db, { now }).applyChanges([change({ kind: "followedFeed", id: feed.id, deleted: true })], 5);

  assert.equal(await followed.getCheck(feed.id), null);
  assert.deepEqual((await new IndexedDbCaptureStore(db).listCaptures()).map(({ id }) => id).sort(), [failed, elsewhere].sort());
});

test("a cursor pulled before this client knew every kind starts again from the beginning, once", async () => {
  const db = await openEnrolledDatabase();
  await putRaw(db, SYNC_META_STORE, 40, SYNC_CURSOR_KEY);
  const storage = new IndexedDbSyncStorage(db, { now });

  assert.equal(await storage.cursor(), 0);
  await storage.applyChanges([], 40);
  assert.equal(await storage.cursor(), 40);
});

test("folding an overview into the account's copy re-files the copy field by field, journals each, and drops the duplicate and its writes", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const overviews = new IndexedDbOverviewStore(db);
  const transcripts = new IndexedDbTranscriptStore(db);
  const video = { ...makeOverview().source, id: VideoId.parse("twice") };
  const theirs = makeOverview({ source: video, topicIds: [TopicId.parse(randomUUID())], tags: ["one", "two"], captureReason: null });
  const mine = makeOverview({ source: video, topicIds: [TopicId.parse(randomUUID())], tags: ["two", "three"], captureReason: "Why" });
  await storage.applyChanges(
    [
      change({ kind: "overview", id: theirs.id, body: theirs }),
      change({ kind: "overviewState", id: theirs.id, body: { overviewId: theirs.id, read: false, favourite: true, userTags: [] } }),
    ],
    2,
  );
  await transcripts.saveTranscript(makeStoredTranscript({ videoId: video.id }));
  await overviews.saveOverview(mine);
  await overviews.setOverviewState(mine.id, { read: true, userTags: ["later"] });

  const fold = await storage.foldOverview(mine.id, theirs.id);

  assert.deepEqual(fold, { from: mine.id, into: theirs.id });
  assert.equal(await overviews.getOverview(mine.id), null);
  assert.deepEqual(await overviews.getOverview(theirs.id), {
    ...theirs,
    topicIds: [...theirs.topicIds, ...mine.topicIds],
    tags: ["one", "two", "three"],
    captureReason: "Why",
  });
  assert.deepEqual(await overviews.getOverviewState(theirs.id), {
    overviewId: theirs.id,
    read: true,
    favourite: true,
    userTags: ["later"],
    asked: [],
  });
  assert.deepEqual(await overviews.getOverviewState(mine.id), {
    overviewId: mine.id,
    read: false,
    favourite: false,
    userTags: [],
    asked: [],
  });
  assert.deepEqual(
    (await readOutbox(db)).map(({ kind, id, change: pending }) => ({
      kind,
      id,
      op: pending.op,
      ...(pending.op === "transcript" ? { overviewId: pending.overviewId } : {}),
    })),
    [
      { kind: "transcript", id: "twice", op: "transcript", overviewId: theirs.id },
      { kind: "overview", id: theirs.id, op: "topics" },
      { kind: "overview", id: theirs.id, op: "tags" },
      { kind: "overview", id: theirs.id, op: "captureReason" },
      { kind: "overviewState", id: theirs.id, op: "state" },
    ],
  );
  const state = (await readOutbox(db)).find((entry) => entry.change.op === "state")!;
  assert.deepEqual(state.change, { op: "state", patch: { read: true, userTags: ["later"] } });
  assert.equal(state.updatedAt, NOW.toISOString());
});

test("a fold onto a copy this device does not hold, or cannot read, touches nothing and says so", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const overviews = new IndexedDbOverviewStore(db);
  const mine = makeOverview();
  await overviews.saveOverview(mine);
  const outboxBefore = await readOutbox(db);
  const unreadableId = randomUUID();
  await putRaw(db, OVERVIEWS_STORE, { id: unreadableId, schemaVersion: CURRENT_SCHEMA_VERSIONS.overview + 1 });

  assert.equal(await storage.foldOverview(mine.id, randomUUID()), null);
  assert.equal(await storage.foldOverview(mine.id, unreadableId), null);

  assert.deepEqual(await overviews.getOverview(mine.id), mine);
  assert.deepEqual(await readOutbox(db), outboxBefore);
});

test("a fold whose copy already matches the account's journals nothing but still lets the duplicate go", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const overviews = new IndexedDbOverviewStore(db);
  const theirs = makeOverview({ tags: ["one"], topicIds: [] });
  await storage.applyChanges([change({ kind: "overview", id: theirs.id, body: theirs })], 1);
  const mine = makeOverview({ source: theirs.source, tags: ["one"], topicIds: [] });
  await overviews.saveOverview(mine);

  await storage.foldOverview(mine.id, theirs.id);

  assert.equal(await overviews.getOverview(mine.id), null);
  assert.deepEqual(
    (await readOutbox(db)).map((entry) => entry.change.op),
    ["transcript"],
  );
});

test("enrolling journals every project and the membership record of every overview still in one, and leaves out overviews taken out", async () => {
  const db = await openTestDatabase();
  const projects = new IndexedDbProjectStore(db);
  const project = makeProject();
  const [kept, removed] = [OverviewId.parse(randomUUID()), OverviewId.parse(randomUUID())];
  await projects.createProject(project);
  await projects.addToProject(project.id, kept);
  await projects.addToProject(project.id, removed);
  await projects.removeFromProject(project.id, removed);
  const storage = new IndexedDbSyncStorage(db, { now });

  await storage.enrol();

  const entries = await recordsPending(storage);
  assert.deepEqual(
    entries.map(({ kind, id, change: pending }) => ({ kind, id, op: pending.op })),
    [
      { kind: "project", id: project.id, op: "replace" },
      { kind: "projectMember", id: projectMemberId(project.id, kept), op: "member" },
    ],
  );
  const member = entries[1]!.change;
  assert.ok(member.op === "member" && member.change.addedBy !== undefined && member.change.removedAt === undefined);
});

test("a pulled project and its membership records arrive, and one an assistant added says so", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const projects = new IndexedDbProjectStore(db);
  const project = makeProject();
  const overviewId = OverviewId.parse(randomUUID());
  const id = projectMemberId(project.id, overviewId);
  const addedBy = { by: "assistant", connectionId: "conn-1", name: "Claude" };

  await storage.applyChanges(
    [
      change({ kind: "project", id: project.id, body: project }),
      change({
        kind: "projectMember",
        id,
        seq: 2,
        body: { id, projectId: project.id, overviewId, addedAt: "2026-11-12T09:00:00.000Z", addedBy, removedAt: null },
      }),
    ],
    2,
  );

  assert.deepEqual(await projects.listProjects(), [project]);
  assert.deepEqual(
    (await projects.listMembers()).map((member) => member.addedBy),
    [addedBy],
  );
});

test("a pulled membership record with a pending local removal stays out until the removal is pushed", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const projects = new IndexedDbProjectStore(db);
  const project = makeProject();
  const overviewId = OverviewId.parse(randomUUID());
  const id = projectMemberId(project.id, overviewId);
  await projects.createProject(project);
  await projects.addToProject(project.id, overviewId);
  await projects.removeFromProject(project.id, overviewId);

  await storage.applyChanges(
    [
      change({
        kind: "projectMember",
        id,
        body: { id, projectId: project.id, overviewId, addedAt: "2026-11-12T09:00:00.000Z", addedBy: { by: "reader" }, removedAt: null },
      }),
    ],
    1,
  );

  assert.deepEqual(await projects.listMembers(), []);
});

test("a project or an overview deleted on another device takes its membership records off this one", async () => {
  const db = await openTestDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const projects = new IndexedDbProjectStore(db);
  const [doomedProject, keptProject] = [makeProject(), makeProject({ name: "Launching my app" })];
  const [doomedOverview, keptOverview] = [OverviewId.parse(randomUUID()), OverviewId.parse(randomUUID())];
  for (const project of [doomedProject, keptProject]) {
    await projects.createProject(project);
    for (const overviewId of [doomedOverview, keptOverview]) {
      await projects.addToProject(project.id, overviewId);
    }
  }

  await storage.applyChanges(
    [
      change({ kind: "project", id: doomedProject.id, deleted: true }),
      change({ kind: "overview", id: doomedOverview, seq: 2, deleted: true }),
    ],
    2,
  );

  assert.deepEqual(
    (await projects.listMembers()).map(({ projectId, overviewId }) => ({ projectId, overviewId })),
    [{ projectId: keptProject.id, overviewId: keptOverview }],
  );
});

test("folding an overview into the account's copy puts the copy in the duplicate's projects, and drops the duplicate's membership writes", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const overviews = new IndexedDbOverviewStore(db);
  const projects = new IndexedDbProjectStore(db);
  const video = { ...makeOverview().source, id: VideoId.parse("twice") };
  const theirs = makeOverview({ source: video });
  const mine = makeOverview({ source: video });
  const project = makeProject();
  await storage.applyChanges([change({ kind: "overview", id: theirs.id, body: theirs })], 1);
  await overviews.saveOverview(mine);
  await projects.createProject(project);
  await projects.addToProject(project.id, mine.id);

  await storage.foldOverview(mine.id, theirs.id);

  assert.deepEqual(
    (await projects.listMembers()).map(({ overviewId }) => overviewId),
    [theirs.id],
  );
  const memberWrites = (await readOutbox(db)).filter((entry) => entry.kind === "projectMember").map(({ id }) => id);
  assert.deepEqual(memberWrites, [projectMemberId(project.id, theirs.id)]);
});

test("a merge's tombstone pulled after Undo put the topic back here leaves it, until the undo is pushed", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const store = new IndexedDbOverviewStore(db);
  const from = await store.createTopic({ name: "Fatherhood" });
  const into = await store.createTopic({ name: "Parenting" });
  const merge = await store.mergeTopic(from.id, into.id);
  await store.restoreTopic(merge!);

  await storage.applyChanges([change({ kind: "topic", id: from.id, rev: 2, seq: 3, updatedAt: null, deleted: true })], 3);

  assert.ok((await store.listTopics()).some((topic) => topic.id === from.id));
});

test("a topic's tombstone with no undo waiting removes it", async () => {
  const db = await openEnrolledDatabase();
  const storage = new IndexedDbSyncStorage(db, { now });
  const store = new IndexedDbOverviewStore(db);
  const topic = await store.createTopic({ name: "Fatherhood" });

  await storage.applyChanges([change({ kind: "topic", id: topic.id, rev: 2, seq: 3, updatedAt: null, deleted: true })], 3);

  assert.deepEqual(await store.listTopics(), []);
});
