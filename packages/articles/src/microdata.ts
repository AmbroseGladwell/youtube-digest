import type { JsonObject } from "./linkedData.js";

const SCHEMA_TYPE = /^https?:\/\/schema\.org\/([A-Za-z]+)$/;

const ATTRIBUTE_VALUE: Record<string, string> = {
  META: "content",
  A: "href",
  AREA: "href",
  LINK: "href",
  AUDIO: "src",
  EMBED: "src",
  IFRAME: "src",
  IMG: "src",
  SOURCE: "src",
  TRACK: "src",
  VIDEO: "src",
  OBJECT: "data",
  DATA: "value",
  METER: "value",
};

const ownerOf = (element: Element): Element | null => element.parentElement?.closest("[itemscope]") ?? null;

const valueOf = (element: Element): unknown => {
  if (element.hasAttribute("itemscope")) {
    return item(element);
  }
  const attribute =
    ATTRIBUTE_VALUE[element.tagName] ?? (element.tagName === "TIME" && element.hasAttribute("datetime") ? "datetime" : null);
  return attribute === null ? element.innerHTML : (element.getAttribute(attribute) ?? "");
};

const item = (scope: Element): JsonObject => {
  const node: JsonObject = {
    "@type": (scope.getAttribute("itemtype") ?? "").split(/\s+/).flatMap((type) => SCHEMA_TYPE.exec(type)?.slice(1) ?? []),
  };
  for (const element of scope.querySelectorAll("[itemprop]")) {
    if (ownerOf(element) !== scope) {
      continue;
    }
    const value = valueOf(element);
    for (const name of (element.getAttribute("itemprop") ?? "").split(/\s+/).filter(Boolean)) {
      const held = node[name];
      node[name] = held === undefined ? value : [...(Array.isArray(held) ? held : [held]), value];
    }
  }
  return node;
};

// The same shape linkedData gives: docs/features/recipe-notes.md, "Declared in microdata".
export const microdata = (document: Document): JsonObject[] => [...document.querySelectorAll("[itemscope][itemtype]")].map(item);
