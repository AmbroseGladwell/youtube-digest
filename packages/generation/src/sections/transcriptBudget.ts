import { captionWords, wordCount } from "@overview/domain";
import type { GenerationInput } from "../GenerationInput.js";
import { NoSpeechError } from "../GenerationError.js";
import { NO_SPEECH_WORDS, noteBudget, type NoteBudget } from "../noteBudget.js";
import { descriptionOf } from "../recipe/videoRecipe.js";
import { isSocialInput } from "../social/SocialGenerationInput.js";
import { isTikTokInput } from "../tiktok/TikTokGenerationInput.js";

const CLIP_MOST_KEY_POINTS = 5;

type CountedInput = Pick<GenerationInput, "transcript" | "video">;

export const transcriptWords = (input: { transcript: readonly { text: string }[] }): number =>
  input.transcript.reduce((total, segment) => total + wordCount(segment.text), 0);

export const isClipInput = (input: object): boolean => isTikTokInput(input) || isSocialInput(input);

// A clip's caption is part of what it says: docs/features/social-posts.md, "Counting the caption".
export const clipCaptionWords = (input: CountedInput): number => (isClipInput(input) ? captionWords(descriptionOf(input)) : 0);

export const wordsToWriteFrom = (input: CountedInput): number => transcriptWords(input) + clipCaptionWords(input);

// Chapters and ranges point into the transcript, so only the key points grow with a caption.
export const spokenBudget = (saidWords: number, captionWordCount = 0): NoteBudget => {
  const spoken = noteBudget("spoken", saidWords);
  if (captionWordCount === 0) {
    return spoken;
  }
  const { keyPoints, wordsPerKeyPoint, bigPictureWords } = noteBudget("spoken", saidWords + captionWordCount);
  return { ...spoken, keyPoints: Math.min(keyPoints, CLIP_MOST_KEY_POINTS), wordsPerKeyPoint, bigPictureWords };
};

export const transcriptBudget = (input: CountedInput): NoteBudget => spokenBudget(transcriptWords(input), clipCaptionWords(input));

export const refuseWithoutSpeech = (input: CountedInput): void => {
  if (wordsToWriteFrom(input) < NO_SPEECH_WORDS) {
    throw new NoSpeechError("too-few-words");
  }
};

// The stop before anything is spent, counted as the note counts: the words said and the caption's, together.
export const saysTooLittle = (segments: readonly { text: string }[], caption: string): boolean =>
  transcriptWords({ transcript: segments }) + captionWords(caption) < NO_SPEECH_WORDS;

// Enough to write a reel's note from its caption alone: docs/features/social-posts.md, "From the caption alone".
export const captionAloneIsEnough = (caption: string): boolean => captionWords(caption) >= NO_SPEECH_WORDS;
