import test from "node:test";
import assert from "node:assert/strict";
import { VideoId, type StoredTranscript } from "@overview/domain";
import { createTestApp } from "../testing/createTestApp.testHelper.js";
import { PodcastTranscriptionsRepository } from "./PodcastTranscriptionsRepository.js";
import { makeScriptedTranscriber, transcribedAudio } from "./ScriptedTranscriber.testHelper.js";

const ASK = {
  id: "0b6f1a4e-6a43-4c39-9a3e-1d2f0f6d2a11",
  caller: "address:abc",
  accountId: null,
  sourceKey: "podcast:ep1",
  audioUrl: "https://media.example/ep1.mp3",
  maxSeconds: 15000,
  reserveSeconds: 1800,
  limitSeconds: 4 * 3600,
};

test("a job whose worker stopped after sending it is picked up where it was, and not sent twice", async () => {
  const transcriber = makeScriptedTranscriber([{ state: "done", result: transcribedAudio() }]);
  const testApp = await createTestApp({}, { transcriber });
  const jobs = new PodcastTranscriptionsRepository(testApp.sql);
  const now = testApp.clock.now;
  await jobs.request({ ...ASK, now });
  const claimed = await jobs.claimNext(now, new Date(now.getTime() + 60_000), now);
  await jobs.markSubmitted(claimed!.id, "fc-from-before", new Date(now.getTime() + 60_000));

  testApp.clock.advance(61_000);
  await testApp.drainTranscriptions();

  const job = await jobs.get(ASK.id, ASK.caller);
  assert.equal(job?.status, "ready");
  assert.equal(transcriber.submitted.length, 0);
  await testApp.close();
});

test("a host that stops answering fails the job rather than holding the reader forever", async () => {
  const transcriber = makeScriptedTranscriber([new Error("connection refused")]);
  const testApp = await createTestApp({}, { transcriber });
  const jobs = new PodcastTranscriptionsRepository(testApp.sql);
  await jobs.request({ ...ASK, now: testApp.clock.now });

  await testApp.drainTranscriptions();

  const job = await jobs.get(ASK.id, ASK.caller);
  assert.equal(job?.status, "failed");
  assert.equal(job?.failure, "failed");
  assert.deepEqual(transcriber.cancelled, ["fc-1"]);
  assert.equal(await jobs.usedSeconds(testApp.clock.now, ASK.caller), 0);
  await testApp.close();
});

test("words a reader never collected are gone a day after they were made", async () => {
  const testApp = await createTestApp({}, { transcriber: makeScriptedTranscriber() });
  const jobs = new PodcastTranscriptionsRepository(testApp.sql);
  await jobs.request({ ...ASK, now: testApp.clock.now });
  await testApp.drainTranscriptions();
  assert.equal((await jobs.get(ASK.id, ASK.caller))?.status, "ready");

  testApp.clock.advance(24 * 60 * 60 * 1000 + 1000);
  await testApp.drainTranscriptions();

  assert.equal(await jobs.get(ASK.id, ASK.caller), null);
  await testApp.close();
});

test("several workers asking at once send a queued job to the host once, and it is counted once", async () => {
  const transcriber = makeScriptedTranscriber([{ state: "done", result: transcribedAudio() }]);
  const testApp = await createTestApp({}, { transcriber });
  const jobs = new PodcastTranscriptionsRepository(testApp.sql);
  await jobs.request({ ...ASK, now: testApp.clock.now });

  await Promise.all(Array.from({ length: 6 }, () => testApp.drainTranscriptions()));

  assert.equal(transcriber.submitted.length, 1);
  assert.deepEqual(await jobs.usage(testApp.clock.now, ASK.caller), { usedSeconds: 1791, episodes: 1 });
  await testApp.close();
});

test("a job finished a second time leaves the month's count as the first finish settled it", async () => {
  const testApp = await createTestApp({}, { transcriber: makeScriptedTranscriber() });
  const jobs = new PodcastTranscriptionsRepository(testApp.sql);
  const now = testApp.clock.now;
  await jobs.request({ ...ASK, now });
  const claimed = (await jobs.claimNext(now, new Date(now.getTime() + 60_000), now))!;
  const transcript: StoredTranscript = {
    videoId: VideoId.parse(claimed.sourceKey),
    segments: transcribedAudio().segments,
    generated: true,
    fetchedAt: now.toISOString(),
  };

  assert.equal(await jobs.markReady(claimed, transcript, 1790.4, now), true);
  assert.equal(await jobs.markReady(claimed, transcript, 1790.4, now), false);
  assert.equal(await jobs.markFailed(claimed, "failed", now), false);

  assert.equal((await jobs.get(ASK.id, ASK.caller))?.status, "ready");
  assert.deepEqual(await jobs.usage(now, ASK.caller), { usedSeconds: 1791, episodes: 1 });
  await testApp.close();
});

const LOOP = Array.from({ length: 40 }, () => "que é").join(" ");

test("a line that loops one phrase is dropped, and audio that only loops has no speech", async () => {
  const talk = { text: "Here is the trick for basil.", startMs: 0, endMs: 2000, confidence: -0.03 };
  const stuck = { text: LOOP, startMs: 2000, endMs: 30_000, confidence: -0.2 };
  for (const [segments, status, kept] of [
    [[talk, stuck], "ready", 1],
    [[stuck], "failed", undefined],
  ] as const) {
    const transcriber = makeScriptedTranscriber([{ state: "done", result: transcribedAudio({ segments: [...segments] }) }]);
    const testApp = await createTestApp({}, { transcriber });
    const jobs = new PodcastTranscriptionsRepository(testApp.sql);
    await jobs.request({ ...ASK, now: testApp.clock.now });

    await testApp.drainTranscriptions();
    testApp.clock.advance(61_000);
    await testApp.drainTranscriptions();

    const job = await jobs.get(ASK.id, ASK.caller);
    assert.equal(job?.status, status);
    assert.equal(job?.transcript?.segments.length, kept);
    assert.equal(job?.failure, status === "failed" ? "no-speech" : null);
    await testApp.close();
  }
});

test("the words are kept without Whisper's confidences, with the lines heard as music marked", async () => {
  const segments = [
    { text: "Here is the trick for basil.", startMs: 0, endMs: 2000, confidence: -0.03 },
    { text: "Go like a heart", startMs: 2000, endMs: 47_000, confidence: -0.95 },
  ];
  const transcriber = makeScriptedTranscriber([{ state: "done", result: transcribedAudio({ segments }) }]);
  const testApp = await createTestApp({}, { transcriber });
  const jobs = new PodcastTranscriptionsRepository(testApp.sql);
  await jobs.request({ ...ASK, now: testApp.clock.now });

  await testApp.drainTranscriptions();
  testApp.clock.advance(61_000);
  await testApp.drainTranscriptions();

  const job = await jobs.get(ASK.id, ASK.caller);
  assert.equal(job?.status, "ready");
  assert.deepEqual(job?.transcript?.musicSegments, [1]);
  assert.deepEqual(Object.keys(job!.transcript!.segments[0]!).sort(), ["endMs", "startMs", "text"]);
  await testApp.close();
});
