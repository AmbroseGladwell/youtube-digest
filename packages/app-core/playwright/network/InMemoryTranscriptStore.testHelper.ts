import {
  isArticleText,
  type ArticleTextStore,
  type KeptSourceText,
  type StoredArticleText,
  type StoredTranscript,
  type TranscriptStore,
  type VideoId,
} from "@overview/domain";

export class InMemoryTranscriptStore implements TranscriptStore, ArticleTextStore {
  #rows = new Map<VideoId, KeptSourceText>();

  async getTranscript(videoId: VideoId) {
    const row = this.#rows.get(videoId);
    return row === undefined || isArticleText(row) ? null : row;
  }

  async saveTranscript(transcript: StoredTranscript) {
    this.#rows.set(transcript.videoId, transcript);
  }

  async getArticleText(key: VideoId) {
    const row = this.#rows.get(key);
    return row !== undefined && isArticleText(row) ? row : null;
  }

  async saveArticleText(text: StoredArticleText) {
    this.#rows.set(text.videoId, text);
  }

  async deleteTranscript(videoId: VideoId) {
    this.#rows.delete(videoId);
  }

  seedTranscript(transcript: KeptSourceText): void {
    this.#rows.set(transcript.videoId, transcript);
  }

  rowFor(key: VideoId): KeptSourceText | null {
    return this.#rows.get(key) ?? null;
  }
}
