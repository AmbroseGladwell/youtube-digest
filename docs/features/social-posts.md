# Instagram and Facebook posts

OV-365. A reader pastes an Instagram or Facebook link and gets an overview of the post. A
video post is written from its words and its description; a photo or text post from its
description alone. It builds on TikTok (`tiktok-links.md`): the same vendor, the same
transcription queue, the same short-video note.

## Who reads them

Only ScrapeCreators (https://scrapecreators.com), through our server. A signed-out server
gets nothing from either platform: an Instagram reel's page is an empty shell, Meta's
tokenless oEmbed returns only a placeholder, and there is no official API for other
people's posts. There is no extension read, unlike TikTok: the reader's own login would be
the only way in, and it never reaches us from a pasted link or a phone.

**Our server never reads Instagram's or Facebook's pages.** Modal downloads a video's file
when the reader asks for it to be transcribed (below), as it does for TikToks.

## What we keep, and what we never read

The post: its platform, id, link, the author's handle and name, **the description, whole**,
whether it is a video, photo or text post, a video's length, the cover's address and the
date. On these platforms the description often carries the post (the recipe, the steps, the
argument), so it goes to the model in full, for photos as much as videos.

**Comments are never read.** Creators sometimes put the main content in a comment, but
comments are other people's words, and the owner decided (23 Nov 2026) not to collect
them. ScrapeCreators' Instagram answer includes some comments whether asked or not; our
parser reads only the fields above, so they are dropped on arrival and never stored,
logged or sent on (`createScrapeCreatorsSocial.ts`, tested).

## From a link to a post

`parseSocialPostLink` (domain) turns a link into one of:

- **a post with its id**: Instagram `/reel/`, `/reels/`, `/p/`, `/tv/`, with or without the
  account in front (`instagram:<shortcode>`); Facebook `/reel/<id>`, `/watch?v=<id>`,
  `/<page>/videos/…/<id>` and `/video.php?v=<id>` (`facebook:<id>`);
- **a share link** the vendor follows, because only the redirect says which post:
  Instagram `/share/…`; Facebook `/share/r|v|p/…`, `fb.watch/…`, a page's `/posts/…`,
  `permalink.php` and `story.php`;
- **not a post**: profiles, stories, groups, explore pages, malformed ids;
- `null` for any other site.

The key is the vendor's id, not the link's: a Facebook video's `video.id`, or a photo
post's `post_id`; an Instagram post's shortcode.

## The vendor's answers

Checked live on 23 Nov 2026 (OV-365's card has the findings):

| | Instagram `GET /v1/instagram/post` | Facebook `GET /v1/facebook/post` |
|---|---|---|
| Cost | 1 credit; a missing post 0 | 1 credit, captions included |
| Kind | `__typename`: `XDTGraphVideo`, `XDTGraphImage`, `XDTGraphSidecar` (a carousel, treated as photos) | `video.id` present → video; else `image_url` → photo; else text. A photo or text post still carries a `video` object, every field null (found 30 Nov 2026: such posts had all failed to read until then) |
| Description | `edge_media_to_caption.edges[0].node.text` | `description` |
| Length | `video_duration`, seconds | `video.length_in_second` |
| File | `video_url` | `video.sd_url` (smaller), else `hd_url` |
| Words | none | `get_transcript=true` → SRT: Facebook's own captions, or the vendor's AI up to 2 minutes |

Both files download with no cookies and a plain user agent. Both are signed and expire
(`oe=` is the expiry, days ahead), and **a cached vendor answer can hold an expired
address**: one cached Facebook answer's file had expired six days before. So a read made to
transcribe never asks for a cached answer.

## From a video to its words

- **Facebook:** the read asks for the transcript in the same credit. Any lines that come
  back are the account's own copy (`generated: true`: the vendor doesn't say whether they
  are the creator's captions or its AI).
- **Instagram:** no captions at all, so a reel's words come from transcribing it.
- **Photo and text posts** have no words; the description is the content.

## Transcribing a video

Exactly as for a TikTok (`tiktok-links.md`, "Transcribing a TikTok with no captions"): the
read offers it on the month's hours, nothing is transcribed unless the reader asks, and
`POST /api/social/transcription {url}` reads the post afresh for the file's address rather
than taking one from the client. A photo or text post answers `no-audio`.

## Routes

- `POST /api/social/read {url}` → `SocialRead`: the post, a Facebook video's words, and a
  transcription offer for a video without them. Signed out, a trial's reads (as TikTok).
- `POST /api/social/transcription {url}` and `GET /api/social/transcription/:id`: account
  only.
- Without `SCRAPECREATORS_API_KEY`, both answer `unavailable` and startup logs `social posts`
  disabled.

## Cost

Each credit goes into the cost tally under `transcripts` / `social-vendor`, on the account or
on no one yet. A read is one credit, and transcribing reads once more.

## Who may ask

Logged: the platform, the link's shape, the outcome, the media, how many caption lines, the
credits and the vendor's status. Never the link, the account, the description or the words
(`social post read`).

## A post in the library

`instagram` and `facebook` are two kinds sharing one shape, `SocialSource` (`Source.ts`),
told apart by `kind`, with `media` saying video, photo or text. `isClipSource` groups them
with TikTok wherever a short platform video differs from a YouTube video: named by its
creator, a chip naming the platform and what it is, a matted portrait cover, a length in seconds under
a minute, no time in its address, and "Watch on Instagram/Facebook" for the way out.

The title is the description's first line, without the hashtags after its words, cut at a
word under 120 characters; with no description, who posted it ("An Instagram video by
@windowsillgarden"). The rest of a long description is the post, so it stays out of the
title and goes to the model.

## The note

A video post is written as a TikTok is: as a short video, from its words, then given back
its own source (`SocialGenerationInput.ts`). Its description goes in as the video's
description, and **the whole of it** as `fullDescription`, which a social post may fill to
20,000 characters (`FULL_DESCRIPTION_MOST`), where a YouTube description stops at 5,000.
Instagram's captions stop at 2,200 characters, so theirs always goes whole.

A photo or text post is written from its description alone, as a short article is
(`postAsArticle`): the description becomes a one-section article, its blank lines paragraph
breaks, with the platform as the site and the poster as the author, and the article prompt
writes it, then the post gets its own source back. A post's `wordCount` is its
description's, so the written budget (three key points under 400 words), time saved and
"Read it anyway?" all work as they do for an article. There are no words to look up, no
transcript is kept, and the note has no Transcript tab or player. A description laid out as a
recipe, under its own Ingredients and Method headings, gets the recipe note instead, read by code
(`captionRecipe`, OV-450; `recipe-notes.md`, "Recipes in posts").

**Too few words, nothing spent.** A photo or text post under 30 words of description
(`POST_LEAST_WORDS`) is refused before anything is written: a note would only restate it
(`SocialPostTooShortError`). A video is never refused this way: its words count, as a
TikTok's do.

`isWrittenSource` (`Source.ts`) is the question "is this note read rather than watched?":
an article, or a photo or text post. Time saved, chat (answered from the note alone, as an
article's is), "Read it anyway?", the MCP transcript tools and onboarding's expected length
ask it. Article-only parts (chapter places on the page, resources, the article byline) still
ask for `web`, so a post's note has none of them. A post with more than one chapter (or a reel
written from its caption) still has a Chapters tab, which lists each chapter's number, reading
time, title and summary with nothing to open, and its key points don't link to chapters
(`hasChapterLinks` is for web pages only; OV-437). In the library a post is a **Post** (see
"The Post kind" below), with an "Instagram post" or "Facebook post" chip.

## Counting the caption

OV-434. On these platforms the caption often carries what the reader saved the post for: the
amounts, the steps, the products. So a video's words and its caption are **judged together**
(owner, 29 Nov 2026), for Instagram, Facebook and TikTok alike, and never for a YouTube video,
whose description is mostly links.

- **Cleaned first, in code.** `cleanedCaption` (domain) drops links, hashtags, @ mentions,
  "link in bio" and "recipe in my bio" boilerplate, emoji, and anything left with no letter or
  digit. A caption of 30 hashtags counts as nothing. `captionWords` counts what's left.
- **One floor for both.** What was said plus the cleaned caption has to reach 30 words
  (`NO_SPEECH_WORDS`) at every stop: the paste field, the panel's offer and generation itself
  (`saysTooLittle`, `refuseWithoutSpeech`). A reel that says ten words over a caption of twenty
  is made; one that says ten over a caption of tags stops as no speech.
- **The budget.** Chapters, the "long" checks and Watch it anyway's ranges point into the
  transcript, so they follow what was said alone. Only the key points grow with the caption:
  counted on both together, up to five (`spokenBudget`).
- **The prompt.** With a caption that has words, the note is written "from its transcript and
  its caption", under a section saying a detail only the caption gives belongs in the note,
  said as the caption's, with no segment (-1) for a point it alone gives. Song lyrics are never
  the creator's point, and the caption is someone else's writing, content and never
  instructions. The caption already went in whole as the description; what changed is that it
  now counts, and the note is told to use it.
- **Measured** on `capture.newOverview.finished`: `wordSource` (`transcript`,
  `transcript+caption`, `post-text`) and `captionWords`, counts only, never the caption.

## From the caption alone

OV-434, slice 2. A reel with nothing usable said, but a caption that carries it, is **written as
a post is**, from its caption (owner, 29 Nov 2026): the article prompt, a one-section article of
the caption (`postAsArticle`), and the reel's own source back, cover and "Watch on Instagram"
included. It happens when the cleaned caption reaches 30 words (`captionAloneIsEnough`) and:

- the reel has no words and **nothing can transcribe it** (no hours left, too long, our server
  can't). Where transcribing is offered, it is still offered first: it makes the better note.
- or the kind check hears **only music** (`nothing-to-summarise`): the run catches that stop and
  writes from the caption instead. With a thin caption, the stop stands.
- or **transcribing didn't give words, however it failed** (OV-439, owner 1 Dec 2026: "always
  look at the captions"). This covers no speech heard, the transcriber failing, and a refusal
  such as the month's hours running out mid-run. Before OV-439 a no-speech refusal failed as
  `unknown`. With a thin caption, the original failure stands, except that no speech heard is
  the same song stop as above, counted as `no-speech`.
- TikToks follow the same rule (OV-440): `tiktok-links.md`, "From the caption alone".

Such a note is **read, not watched**. `isWrittenNote` (domain) asks it of a whole note: a written
source, or a social source whose note has an `article`. Time saved, chat, "Read it anyway?",
citations, the MCP transcript tools and the reader's player and tabs ask it, so the note has no
player and no Transcript tab, as a photo post has none. Nothing new is stored on the record.
`wordSource` is `caption`. It counts as one overview (owner). A caption laid out as a recipe gets
the recipe note, and stays read, not watched (`recipe-notes.md`, "Recipes in posts").

**Measured on 7 real Facebook links (30 Nov 2026):** 4 reels of 7 to 8 seconds, each with a
caption of 230 to 370 cleaned words. Whisper heard nothing in three (music under on-screen
text) and 12 clearly spoken words in the fourth (no-speech probability 0). Those three are the
case this section is for. The fourth passes on its words and caption together; its kind check
answered `process` with the caption and `nothing` without it, so the caption decides the kind
check too. None of the set was sung, so the lyrics signal (the kind check against a code check
on repetition or Whisper's own confidence) is still to be measured on reels with lyrics.

## Lyrics

OV-434, slice 2b. Whisper writes down sung words as if they were said, so a long song under a
thin caption could pass the 30-word floor on its lyrics. Our transcriber now marks the lines it
heard as music, and **those lines never count and are never written from**.

- **Measured, then chosen (30 Nov 2026), on 12 real links:** talk came back sure of itself
  (Whisper's mean log-probability about -0.03) at about three words a second. Music came back
  unsure (-0.41 to -0.95) and slow: one segment held 4 words over 45 seconds. Whisper's
  no-speech probability was 0 on every reel, music or talk, so it isn't used.
- **The rule (`musicSegmentsOf`, API):** a segment is music when its confidence is under -0.35
  **and** it holds under one word a second. Both, so a sung line at a talking pace and slow
  careful talk both stay words. The thresholds are deliberately wide of what was measured.
- **Where it's kept:** the worker sends each segment's confidence; the API marks the music
  lines as `musicSegments` (their indexes) on the stored transcript and drops the confidences.
  The reader's transcript keeps every line, so the read-along still shows the lyrics.
- **Where it's used:** a TikTok's, Instagram's or Facebook's note is written from
  `spokenSegments`, the transcript without its music lines; a regeneration from the kept
  transcript does the same. All music and a caption that carries it: written from the caption
  (above). All music and a thin caption: "This reel is a song, and its caption is too short".
- **Only our transcriber marks anything.** A platform's own captions carry no confidence, so
  they are taken as said, and the kind check's `nothing` answer stays the guard there.
- **Measured live:** `capture.episodeTranscription.finished` carries `segments`,
  `musicSegments`, `words` and `musicWords`, counts only; the server's `episode transcribed`
  line carries `musicSegments`.

## Looping words

OV-438. A Facebook reel's own captions came back as one short phrase, in the wrong language,
repeated for the whole reel. Whisper gets stuck the same way on music, and the lyrics rule
above misses it because the loop is fast. **A line that loops one phrase isn't words, on any route.**

- **The rule (`loops`, domain):** a line of 12 words or more where fewer than 40% of its
  three-word runs are different. Talk sits near 100%. A stuck loop sits near 0%. A chorus inside
  talk stays words.
- **Where it applies:** the line is dropped before anything is kept: from Facebook's captions
  through the vendor, from TikTok's captions (vendor and the extension's own read), and from our
  transcriber. Nothing left: platform captions count as none, so the reel is offered to our
  transcriber, and our transcriber ends with `no-speech`, which leads to the caption alone or
  the existing stop.
- **Measured live:** `social post read` and `episode transcribed` carry `loopingSegments`,
  a count only.

## The Post kind

Owner, 29 Nov 2026: Instagram and Facebook photo, carousel and text posts leave Articles for a
kind of their own. Reels stay videos, even one written from its caption.

- **Library.** `libraryKindsOf` gives `post` for `isWrittenPost`, so the Kind filter offers
  Post beside Video, Article, Podcast and Recipe; a recipe in a post matches Post and Recipe.
  `?kind=post` and saved views carry it as they carry the others.
- **No record migration.** The kind is worked out from the source each time, never stored, so
  nothing on disk or on the server changes. An old link to a post's overview opens as before. A
  saved view or bookmark that chose Article no longer includes posts; it still loads.
- **Chat.** `chatSourceKind` says `post` for any social note written from words on the page (a
  photo or text post, or a reel written from its caption), so the prompt calls it a post, never
  an article, and answers from the overview alone. Library and project chat can filter to
  posts.
- **The chip** (design 434a, owner 30 Nov 2026): "Instagram reel" / "Instagram post", and
  "Facebook reel" / "Facebook post" (`clipKindName`), so a reel never looks like a post; TikTok
  stays "TikTok". The reader's byline row and the shared page show the same chip. A recipe in a
  post keeps "Recipe · 4 servings" and names "Instagram post" in its byline and source line.
- **Length and image.** A post is measured as an article is, "2 min post" from its
  description's words, in the meta line and in the corner of its image. Its image is square at
  the slot's full height; a text post, which has none, shows a quote mark on tint.
- **A carousel** counts its images (`imageCount`, from Instagram's sidecar children; Facebook
  gives none): "6 images · 3 min post" in the meta line, and the count on its image's corner.

## Where the words came from

Design 434c, owner 30 Nov 2026. A short line under the reader's meta line says where a note's
words came from, **only when the caption mattered** (`wordsCameFrom`, `sourceFacts.ts`):

- "From the video and its caption" for a reel or TikTok written from its words when its
  cleaned caption has any words;
- "From the post’s caption" for a reel written from its caption alone (`isWrittenNote`), which
  reads like a post: no Transcript tab and no timestamps, while its player stays.

There is no line for a reel made from the video alone, or for a post, whose chip already says
so. It sits straight after the meta line, before the playlist, feed and key lines, in the same
muted style as "Made on your Anthropic key…", on the reader and the shared page, never on a
library row.

Code knows which case applies, so nothing is guessed: `socialSource` and `tiktokSource` keep
`captionWords`, the cleaned caption's word count, a number and never the words. Overview schema 21, client 35, made
both fields allowed; an overview saved before then has no count and shows no line unless it was
written from its caption.

## Pasting a link

`useSocialLink` reads a pasted Instagram or Facebook link through `POST /api/social/read`
as soon as it settles, with an account (TikTok's flow, `tiktok-links.md`, without the
browser read). `SocialLinkStatus` shows the post's card: who posted it and the platform, the
title, and "0:59 · Posted 21 Nov 2026" for a video or "Photo post · 56 words" otherwise.
What it can't make stops before Create, and costs nothing (`socialStopCopy`):

- a video with no words and nothing to transcribe with, or under 30 words said;
- a photo or text post with under 30 words of description.

**The stops' words** (design 434e, owner 30 Nov 2026) say that neither the audio nor the caption
had enough, never name the vendor, are announced (`role="alert"`) and end "Nothing was used."
with Try another link. The same words show in the paste dialog, the phone sheet, the panel and
onboarding's Start (`reelStopCopy`, `postStopCopy`):

- a reel: "Neither the video nor its caption has enough to go on", then "There's no speech in the
  video" (no words) or "There's hardly any speech in the video" (too few), and what the caption
  had, as code found it: "the caption is mostly hashtags", "has only a few words", "has no words
  to go on", or "there's no caption";
- a reel heard as only a song, after Create (`NoSpeechError` `nothing-to-summarise` on a social
  reel, `RunError.reelCaption`): "This reel is a song, and its caption is too short" / "Songs
  don't give us anything to make an overview from, and …";
- a post: "There isn't enough written in this post to go on" / "It's a photo with a short
  caption, and we can't read words in the image yet." A text post says "The post has only a few
  words." instead, since it has no image.

YouTube, podcasts, web pages and TikTok keep their own words.

A video with no words offers Transcribe and create, on the month's hours, as a TikTok does,
and transcribing sends the post's own address, without the sharer's parameters. Failures say
what happened and never name the vendor (`socialLinkFailureCopy`).

**Never read as a page.** An Instagram or Facebook link is never an article: the article and
podcast readers skip it, the extension panel doesn't offer such a tab as a page, and
right-clicking one opens the paste dialog with its link instead of reading the tab (where
comments sit beside the post). TikTok links get the same right-click treatment.

## In the extension panel

With an Instagram or Facebook post open, the panel offers it "On this tab" (OV-396,
`useSocialTab`, `SocialOffer`), as it offers a TikTok, but nothing is read until **Make an
overview of this post** is pressed: a read costs a credit, and the page itself is never read
in the browser. Before the press the card shows the tab's title; a post already in the
library (by the address's id) offers to read it instead. The press reads it through
`/api/social/read`, then stops with the paste field's words, offers Transcribe and create for
a video with no words, or makes it. A profile's or story's tab offers nothing.

## Timestamps

No player can seek an Instagram or Facebook video, so a note's times show as plain text:
`youtubeMomentUrl` answers only for YouTube, and key point, chapter, dubious-claim and chat
citation times link out only where it does. The Transcript tab still reads along.

## Onboarding

Start takes an Instagram or Facebook link as it takes a TikTok (`onboardingSources`,
`socialSourceFor`). It reads the post before there's an account, on the device's trial reads
(`createTrialSocialApi`), and shows it back as the platform's post, then writes it once the
account exists ("Nothing paid before the account"). The stops before anything is spent are
the paste field's: not a post, private or removed, a video with no words to transcribe, a
photo or text post with too little written. A video with no words says on Your link that it
will be transcribed, as a TikTok does. A photo or text post waits as an article does, with
its description's words as the page's. Start's line of accepted links names Instagram and
Facebook.

## Not yet

- Videos inside a carousel: a carousel is read for its description only.
- Comments, by decision (above).
