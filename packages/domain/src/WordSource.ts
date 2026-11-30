import { z } from "zod";

// Where a short platform post's note took its words from: docs/features/social-posts.md, "Counting the caption".
export const WordSource = z.enum(["transcript", "caption", "transcript+caption", "post-text"]);
export type WordSource = z.infer<typeof WordSource>;

const { transcript, "transcript+caption": transcriptAndCaption, "post-text": postText } = WordSource.enum;

export const wordSourceOf = (written: boolean, captionWordCount: number): WordSource => {
  if (written) {
    return postText;
  }
  return captionWordCount > 0 ? transcriptAndCaption : transcript;
};
