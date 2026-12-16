import { EMBEDDING_DIMENSIONS } from "./createOpenAiEmbedder.js";
import type { Embedder } from "./Embedder.js";

export interface ConceptEmbedder extends Embedder {
  calls: string[][];
  failing: boolean;
}

const CONCEPT_DIMENSIONS = 100;
const words = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];

const wordSlots = new Map<string, number>();

// A slot per word, never a hash: two words sharing one made OV-430's suggested-question pairs flaky.
const slot = (word: string): number => {
  const known = wordSlots.get(word);
  if (known !== undefined) {
    return known;
  }
  const next = CONCEPT_DIMENSIONS + wordSlots.size;
  if (next >= EMBEDDING_DIMENSIONS) {
    throw new Error(`The concept embedder has no slot left for "${word}"`);
  }
  wordSlots.set(word, next);
  return next;
};

// Each word group is one idea, so texts sharing an idea and no word land close together.
export const makeConceptEmbedder = (concepts: string[][]): ConceptEmbedder => {
  const embedder: ConceptEmbedder = {
    model: "concept-test",
    dollarsPerMillionTokens: 0.02,
    dimensions: EMBEDDING_DIMENSIONS,
    calls: [],
    failing: false,
    async embed(texts) {
      embedder.calls.push(texts);
      if (embedder.failing) {
        throw new Error("The embedding service is down");
      }
      const vectors = texts.map((text) => {
        const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
        for (const word of words(text)) {
          const concept = concepts.findIndex((group) => group.includes(word));
          if (concept === -1) {
            vector[slot(word)]! += 0.1;
          } else {
            vector[concept]! += 1;
          }
        }
        return vector;
      });
      return { vectors, tokens: texts.reduce((total, text) => total + words(text).length, 0) };
    },
  };
  return embedder;
};
