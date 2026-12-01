import {
  StoredArticleText,
  StoredTranscript,
  readStoredRecord,
  type ArticleTextStore,
  type TranscriptStore,
  type VideoId,
} from "@overview/domain";
import { TRANSCRIPTS_STORE } from "./localDatabaseSchema.js";
import { promisifyRequest } from "./promisifyRequest.js";

const readable = <T>(raw: unknown, schema: Parameters<typeof readStoredRecord<T>>[1]): T | null => {
  if (raw === undefined) {
    return null;
  }
  const read = readStoredRecord(raw, schema, []);
  return read.status === "read" ? read.record : null;
};

// Discards, never quarantines: docs/features/record-migrations.md, "Not every store deserves the same treatment".
export class IndexedDbTranscriptStore implements TranscriptStore, ArticleTextStore {
  #db: IDBDatabase;

  constructor(db: IDBDatabase) {
    this.#db = db;
  }

  async #raw(key: VideoId): Promise<unknown> {
    const store = this.#db.transaction(TRANSCRIPTS_STORE, "readonly").objectStore(TRANSCRIPTS_STORE);
    return promisifyRequest<unknown>(store.get(key));
  }

  async #put(row: StoredTranscript | StoredArticleText) {
    const store = this.#db.transaction(TRANSCRIPTS_STORE, "readwrite").objectStore(TRANSCRIPTS_STORE);
    await promisifyRequest(store.put(row));
  }

  async getTranscript(videoId: VideoId) {
    return readable(await this.#raw(videoId), StoredTranscript);
  }

  async saveTranscript(transcript: StoredTranscript) {
    await this.#put(transcript);
  }

  async getArticleText(key: VideoId) {
    return readable(await this.#raw(key), StoredArticleText);
  }

  async saveArticleText(text: StoredArticleText) {
    await this.#put(text);
  }

  async deleteTranscript(videoId: VideoId) {
    const store = this.#db.transaction(TRANSCRIPTS_STORE, "readwrite").objectStore(TRANSCRIPTS_STORE);
    await promisifyRequest(store.delete(videoId));
  }
}
