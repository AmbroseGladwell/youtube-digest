import test from "node:test";
import assert from "node:assert/strict";
import {
  AnalyticsEventBatch,
  MAX_ANALYTICS_BATCH_EVENTS,
  SharedPageEventBatch,
  parseAnalyticsEvent,
  parseSharedPageEvent,
} from "./AnalyticsEventBatch.js";

const AT = "2026-10-01T09:00:00.000Z";
const context = { surface: "web", layout: "full", appVersion: "0.4.1", platform: "macos" } as const;

test("an event in the catalogue with the properties it declares is read", () => {
  assert.deepEqual(parseAnalyticsEvent({ name: "mcp.consentScreen.declined", props: { plan: "free" }, at: AT }), {
    name: "mcp.consentScreen.declined",
    props: { plan: "free" },
    at: AT,
  });
  assert.deepEqual(parseAnalyticsEvent({ name: "mcp.consentScreen.approved", props: {}, at: AT })?.name, "mcp.consentScreen.approved");
});

test("a name the catalogue doesn't have is refused", () => {
  assert.equal(parseAnalyticsEvent({ name: "mcp.consentScreen.opened", props: {}, at: AT }), null);
});

test("free text or a URL in a property is refused, whether declared or not", () => {
  assert.equal(parseAnalyticsEvent({ name: "mcp.consentScreen.declined", props: { plan: "https://x.test/a" }, at: AT }), null);
  assert.equal(parseAnalyticsEvent({ name: "mcp.consentScreen.approved", props: { note: "what the reader typed" }, at: AT }), null);
});

test("a kept link's events from a client older than linkKind still count, and a newer one's kind is checked", () => {
  const made = { plan: "free", captureSurface: "panel", keptFrom: "phone", waitingFor: "extension", waitedMinutes: 3, byExtension: true };
  const name = "keptLinks.queue.keptLinkMade";
  assert.notEqual(parseAnalyticsEvent({ name, props: made, at: AT }), null);
  assert.notEqual(parseAnalyticsEvent({ name, props: { ...made, linkKind: "article" }, at: AT }), null);
  assert.equal(parseAnalyticsEvent({ name, props: { ...made, linkKind: "recipe" }, at: AT }), null);
});

test("an older client's event still counts without a property added since, and a newer one's is checked", () => {
  const finished = {
    overviewId: "6f1c2a4e-8b3d-4c5e-9f7a-1b2c3d4e5f60",
    from: "dialog",
    transcriptSource: "service",
    durationMs: 900,
    reasonGiven: false,
    novelty: "original",
    standsOut: false,
    tagsReused: 0,
    tagsAdded: 3,
  };
  const name = "capture.newOverview.finished";
  assert.deepEqual(parseAnalyticsEvent({ name, props: finished, at: AT })?.props, finished);
  const newer = { ...finished, howToApplyWritten: true, howToApplyItems: 0, personalised: true };
  assert.deepEqual(parseAnalyticsEvent({ name, props: newer, at: AT })?.props, newer);
  assert.equal(parseAnalyticsEvent({ name, props: { ...newer, howToApplyItems: -1 }, at: AT }), null);
});

test("a library row's events from a build before OV-407 still count without its layout and plan", () => {
  const overviewId = "6f1c2a4e-8b3d-4c5e-9f7a-1b2c3d4e5f60";
  const older = [
    { name: "library.overviewCard.opened", props: { overviewId, from: "title" } },
    { name: "library.overviewCard.readSwitched", props: { overviewId, read: true } },
    { name: "library.overviewCard.favouriteSwitched", props: { overviewId, favourite: true } },
    { name: "library.overviewCard.listenPressed", props: { overviewId, listening: true } },
  ];
  for (const { name, props } of older) {
    assert.deepEqual(parseAnalyticsEvent({ name, props, at: AT })?.props, props, name);
    assert.deepEqual(parseAnalyticsEvent({ name, props: { ...props, rowLayout: "banner", plan: "plus" }, at: AT })?.props, {
      ...props,
      rowLayout: "banner",
      plan: "plus",
    });
  }
});

test("a batch is one context and between one and the maximum number of events", () => {
  const events = [{ name: "mcp.consentScreen.approved", props: {}, at: AT }];
  assert.ok(AnalyticsEventBatch.safeParse({ context, events }).success);
  assert.ok(!AnalyticsEventBatch.safeParse({ context, events: [] }).success);
  assert.ok(!AnalyticsEventBatch.safeParse({ context, events: Array(MAX_ANALYTICS_BATCH_EVENTS + 1).fill(events[0]) }).success);
  assert.ok(!AnalyticsEventBatch.safeParse({ context: { ...context, appVersion: "0.4.1 (Reader's Mac)" }, events }).success);
  assert.ok(!AnalyticsEventBatch.safeParse({ context: { ...context, url: "https://x.test" }, events }).success);
});

test("what the app dropped is a count on the batch, not an event", () => {
  const events = [{ name: "mcp.consentScreen.approved", props: {}, at: AT }];
  assert.ok(AnalyticsEventBatch.safeParse({ context, events, dropped: 3 }).success);
  assert.ok(!AnalyticsEventBatch.safeParse({ context, events, dropped: 0 }).success);
  assert.equal(parseAnalyticsEvent({ name: "analytics.queue.dropped", props: { count: 3 }, at: AT }), null);
});

test("a batch from a reader with no account carries the anonymous id they agreed to, and it must be an id", () => {
  const events = [{ name: "analyticsConsent.prompt.accepted", props: { asked: "first" }, at: AT }];
  assert.ok(AnalyticsEventBatch.safeParse({ context, events, anonymousId: "4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d" }).success);
  assert.ok(!AnalyticsEventBatch.safeParse({ context, events, anonymousId: "reader@example.com" }).success);
});

test("an overview's id is the one id an event may carry, and it must be an id", () => {
  const overviewId = "0b7c9d2e-4f61-4a8b-9c3d-2e1f0a9b8c7d";
  assert.deepEqual(parseAnalyticsEvent({ name: "reader.tabs.switched", props: { overviewId, tab: "chapters" }, at: AT })?.props, {
    overviewId,
    tab: "chapters",
  });
  assert.equal(parseAnalyticsEvent({ name: "reader.tabs.switched", props: { overviewId: "dQw4w9WgXcQ", tab: "chapters" }, at: AT }), null);
  assert.equal(parseAnalyticsEvent({ name: "reader.tabs.switched", props: { tab: "chapters" }, at: AT }), null);
});

test("a shared link's batch carries a view id and can only say what happened on a shared page", () => {
  const events = [{ name: "sharedPage.tabs.switched", props: { tab: "transcript" }, at: AT }];
  const viewId = "6f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b";
  assert.ok(SharedPageEventBatch.safeParse({ context, viewId, events }).success);
  assert.ok(!SharedPageEventBatch.safeParse({ context, events }).success);
  assert.ok(!SharedPageEventBatch.safeParse({ context, viewId: "visitor-7", events }).success);
  assert.equal(parseSharedPageEvent(events[0]!)?.name, "sharedPage.tabs.switched");
  assert.equal(parseSharedPageEvent({ name: "mcp.consentScreen.approved", props: {}, at: AT }), null);
});
