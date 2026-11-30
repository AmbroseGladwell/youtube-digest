import { z } from "zod";

// Where a short platform post's note took its words from: docs/features/social-posts.md, "Counting the caption".
export const WordSource = z.enum(["transcript", "caption", "transcript+caption", "post-text"]);
export type WordSource = z.infer<typeof WordSource>;

const { transcript, caption, "transcript+caption": transcriptAndCaption, "post-text": postText } = WordSource.enum;

export type NoteWords = "post" | "caption" | "spoken";

export const wordSourceOf = (written: NoteWords, captionWordCount: number): WordSource => {
  if (written === "post") {
    return postText;
  }
  if (written === "caption") {
    return caption;
  }
  return captionWordCount > 0 ? transcriptAndCaption : transcript;
};
