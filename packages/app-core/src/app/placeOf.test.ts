import { describe, expect, it } from "vitest";
import { placeOf } from "./placeOf.js";

describe("placeOf", () => {
  it.each([
    ["/", { kind: "library" }],
    ["/projects", { kind: "projects" }],
    ["/projects/p1", { kind: "project", projectId: "p1" }],
    ["/overviews/o1", { kind: "overview", overviewId: "o1" }],
    ["/ask", { kind: "ask" }],
    ["/queue", { kind: "queue" }],
    ["/settings", { kind: "settings" }],
    ["/settings/voice", { kind: "settingsSection", section: "voice" }],
  ])("names %s", (pathname, place) => {
    expect(placeOf(pathname)).toEqual(place);
  });

  it.each(["/sign-in", "/start", "/privacy", "/settings/nonsense", "/projects/", "/projects/p1/extra", "/elsewhere/x"])(
    "has no place for %s",
    (pathname) => {
      expect(placeOf(pathname)).toBeNull();
    },
  );
});
