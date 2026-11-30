// A video with no words to find and none we can transcribe, found before anything was spent.
export class SocialNoWordsError extends Error {
  readonly caption: string;

  constructor(caption: string) {
    super("The video has no words, and none can be transcribed");
    this.caption = caption;
  }
}
