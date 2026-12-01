# Article text

OV-432. From 30 Nov 2026 every new article overview keeps the text of the page it was made
from, as the reader's own copy, under the same rule as a transcript: it belongs to one
account, never reaches a shared copy, and goes with the overview and with the account.
Before this, `article-notes.md` ("No article text is kept", 2 Nov) threw the text away once
the overview was written. Nothing in that decision rested on more than not needing it yet:
privacy was already settled by OV-295's per-account transcripts, so the same rule covers it.

What it unlocks comes on its own cards: highlights on the article (Notes), the article in the
library export, an assistant checking a claim against it, chat citing `{ paragraph }`, and
regenerating without the live page.

## What is kept

`StoredArticleText` (`packages/domain`): the page's key, `kind: "article"`, its sections and
when it was read.

- **Sections** are the extractor's: a heading (null before the first), its level and its id
  on the page.
- **Paragraphs** sit inside sections, each with a `number` and a `kind`.
- **The number is the generator's.** `articleTextOf` splits a section's text on blank lines
  exactly as `articleParagraphs` does, so paragraph 12 here is the paragraph 12 the model was
  shown, which an overview's places and chat's citations already use. Numbers run 0, 1, 2…
  across the whole article; the schema refuses a record that skips or repeats one, since a
  highlight anchored to a number would land on the wrong text. A highlight will be a
  paragraph number plus a character range within it.
- **Kinds** are paragraph, list item, numbered item, quote, code, caption and table cell,
  read from the block's place on the page (`kindOf` in `articleSections.ts`). Headings are
  sections, not paragraphs, so they are never numbered. A device that predates kinds, or
  kinds that don't line up with the paragraphs, gives plain paragraphs.
- **Not kept:** the page's HTML, its images (the share image stays a URL, as
  `article-image-url-only` decided), and its links. Copying images is a later, separate
  decision.

Whitespace inside a block is collapsed as it always was, code included, so the numbering
can't drift from what the generator saw.

## Where it lives

In the same place as a transcript: the device's `transcripts` store and the server's
`account_transcripts`, under the page's `web:` key. `KeptSourceText` is the union a row
holds. So sync, the upload journal, "only beside a note", the sweep on delete and the
account cascade are the transcript's own (`transcript-storage.md`, "Following the reader
across devices").

- **On the device.** `runArticleOverviewGeneration` keeps the text before the note is
  written, so the note's journal entry finds it to send. `ArticleTextStore` is the
  interface; `IndexedDbTranscriptStore` implements it beside `TranscriptStore`, whose
  `getTranscript` never returns an article's row.
- **Up.** `PUT /transcripts/:key` takes either kind. Article text is checked by
  `articleTextFault` (the path's own key, a `web:` key, some words) and kept only while a
  live note of the account's is on that page.
- **Down.** `GET /transcripts/:key` serves the kept copy. A page is never fetched afresh to
  fill a miss: the copy may have been read through the reader's own signed-in session, and
  a fresh fetch would be a different text. So a miss is a 404.
- **Per reader.** Two readers saving one page hold two copies. A page read in the
  extension, behind the reader's own paywall, never reaches another account.

## Over MCP

`get_transcript` and `search_transcripts` read and search it (OV-432 slice 2), so an
assistant checks a claim against the page instead of fetching it again.

- **Read.** `get_transcript` gives the page's title, site and link, then the text under its
  headings, each paragraph as `[n]` with its kind marked (`•` a list item, `>` a quote,
  "(code)" and so on) and each heading linked to its place on the page. A long page comes in
  parts of at most 30,000 characters (`articleTextPart`); `paragraph` starts at a number, and
  the cursor is the next paragraph's number. A part starting mid-section repeats its heading.
  `from`, a time, is refused on a page, and `paragraph` on a video.
- **Searched.** `transcript_passages` holds a page a paragraph a row, with `paragraph` in place
  of `start_ms`/`end_ms` (migration V0054; a row has one or the other). A match names the
  paragraph and its sentence, words in bold. Rows kept before the index are indexed by the
  same backfill a transcript's are.
- **Not yet in the app's search.** The app's own search (`/search/transcripts`) leaves
  paragraph rows out. Chat's keyword minutes from other overviews read them (slice 5, "In
  chat" below), and an overview's own chat reads its whole text.
- **Missing.** An older page says no text was kept and points to its link.

## The Article tab

Slice 3. An article or recipe page whose text was kept gets an **Article** tab where a video has
its Transcript: Overview, Article, then Chapters when there is more than one. A page saved before
30 Nov 2026 has no text and so no tab (`webPageTabs`); a shared page never has it, since a share
never carries the text. No Design round: it borrows the transcript's head.

- **Read.** `ArticleTextPanel` shows the sections' headings, paragraphs, lists (neighbouring items
  of one kind make one list, `paragraphRuns`), quotes and code as the page had them. Captions and
  table cells read as smaller muted lines. No paragraph numbers: they are for assistants and
  citations, not readers.
- **Search and Copy.** The transcript's search bar (`TextSearchBar`, now shared) finds words in
  the text, steps through matches and scrolls each into view. Copy puts the title, site, link and
  text on the clipboard. On a short screen the head scrolls away rather than covering the text.
- **Where it reads from.** `useArticleTextQuery`: the device's copy, then the account's through
  `GET /transcripts/:key`, never the page. Keeping the text after a generation invalidates the
  query, so the tab appears on the open note without a reload.
- **Counted.** `reader.tabs.switched` with `tab: "article"`, and `reader.articleText.searched`
  (match count, never the words), `searchCleared`, `matchStepped`, `copied`.
- **Regenerating** still reads the page afresh, and the dialog that asks for the page open in
  Chrome now says so, no longer "we don't keep a copy".

## In chat

Slice 4. A question about an article or recipe page whose text was kept is answered from that
text as well as the overview, as a video's is from its transcript (`chats.md`, "Articles and
recipe pages"). A page with no text kept is answered from its overview alone, as before.

- **The prompt** (`pageTextPrompt` in `chatPrompt.ts`) puts the whole text after the overview,
  under its headings, a paragraph a line with its id: `[p3] • The town finds the rest by
  spring.` (`articlePassages.ts`; `p` is the paragraph's number plus one, so the ids read like
  a transcript's and `citedIds` needs no change). Kinds keep MCP's markers. It asks for the
  paragraphs an answer rests on, `inSource` only when the text backs it, and says the text is
  what the page held, without images, links or what loaded later.
- **Citations** are `{ paragraph }`, the stored number, worked out by `citationsOf` from the
  ids the model gave; an id the text doesn't have is dropped. The chat schema has allowed them
  since OV-308, so no migration. A paragraph citation makes the answer `inSource`.
- **In the app** a paragraph cited shows as a chip named by its opening words
  (`ChatParagraphCitation`; readers never see paragraph numbers). It opens the Article tab and
  marks the paragraph, scrolled into view. With the text not on the device the chip names "The
  page's text" and goes nowhere. The labels say "Not from the article" and "Answers come from the
  article and its overview" (`chatWords(kind, textKept)`), and the announcement counts
  paragraphs. Following a chip is `reader.chat.citationFollowed` with `to: "source"`.
- **Over MCP**, `get_chat` names a citation "paragraph n of the page's text", the number
  `get_transcript` takes as `paragraph`.
- **Logs:** `api.chat.answered` and `api.chat.failed` carry `pageText: true` when it was read.
- **Other pages' paragraphs** (slice 5). The search by words for details across other sources
  (`chats.md`, "Details from other transcripts") takes paragraph rows too: a hit is a
  `SourcePassage`, a minute or a paragraph, with its neighbours either side. A paragraph goes in
  as `[S2.p14] …` (no time), and an answer citing it gets
  `{ overviewId, title, item: null, paragraph }` (chat schema 9, client 36). `get_chat` names it
  "paragraph n of the page's text for" that overview. In the app the chip reads "Title · The
  page's text" and opens that page's Article tab at the paragraph (`ARTICLE_PARAGRAPH_STATE`).
  Overview and library chats change together.
- **Measured through the endpoint** on 30 Nov 2026 (`chatHarnessCheck.ts`, with each page's
  `article.json` stored as its text): three articles and three recipe pages from the library, 21 to
  155 paragraphs, 12 questions each asked twice, 144 answers on Luna.
  - **Cited the right paragraph** (or the one beside it) 89 of 90 times, and named the expected
    detail 90 of 90: 30 answered by the overview too, 48 only by the text, and 11 of 12 needing
    two far-apart paragraphs. The miss cited the neighbours of one of the two.
  - **Declines:** 12 of 12 off-subject questions declined. Of 36 fair questions the page doesn't
    answer, 24 added general knowledge, labelled as such. The other 12 asked for a detail only the
    page could hold (a salary, a dose, a funding round) and were declined, as the rule asks.
  - **Amounts:** each scaling request gave the recipe's own servings and pointed to the servings
    control, with no amount worked out. Code found no number that neither the overview, the text
    nor the question holds, except general knowledge given as such and "eight" written as 8.
  - **Cost:** about 7,100 prompt tokens at the median and 11,700 at most, 91% read from the
    cache: a message cost $0.00016 at the median and $0.0015 at most, about twice an overview-only
    answer.

## When it changes

- **Regenerating** reads the page again (`article-panel.md`), so its text is replaced.
- **Deleting** the last note on the page forgets the server's copy, as for a transcript.
- **Deleting the account** cascades from `accounts`.
- **Older article overviews** keep no text and show no Article tab. There is no backfill in
  OV-432.

## Counted

`article.text.stored` (its characters and paragraphs, never words or the page) when a new
article overview keeps its text, and `article.text.missing` when it doesn't: `unreadable`
(it didn't fit the record) or `notSaved` (the device refused the write). Either way the
overview is written. Both carry `plan`. The server logs the upload through the transcript
lines, with `kind: "article"` and a paragraph count.
