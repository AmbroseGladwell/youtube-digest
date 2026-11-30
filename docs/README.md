# Docs

Five folders, five different questions.

## `prototype/` — why the original build is the way it is

- `decisions.md` — why the product and the pipeline work the way they do. Read this before changing anything.
- `constraints.md` — what was hit and what it cost. The first half outlives the prototype; the second half is environment-specific.
- `open-questions.md` — unresolved, with the evidence attached.

## `architecture/` — the real build's system-level architecture

- `architecture-options.md` — the models considered for a real build, and the trade-offs between them.
- `v1-architecture-decisions.md` — what was actually decided: the free/paid split, the stack, hosting, data layer, and the monorepo layout.
- `tiers.md` — what signed-out, free, BYO Plus and Plus readers can do: generation on our
  key within a quota counted by the server, own-key overviews counted on a free account,
  every feature free and volume paid for, the table of limits, what an own-key overview
  costs us, price guidance, why signed out sees no overviews and how onboarding's one is
  counted, and what the reader sees at the limit.
- `model-comparison.md` — OV-92's experiment on which model writes the best overview for
  the least: production's own prompt, schema and retry run on twenty of the reader's videos
  per model, with tokens, latency and cost measured from the providers' own usage reports,
  the four run outcomes, the automatic checks and what each catches, the pairwise judge
  that never reads its own provider's notes, the blind A/B check that calibrates it, the transcript set,
  the budget, how to run it, and the results; and OV-230's run of How to apply for three
  different readers against a noise floor of two runs for nobody, measured by code.
- `cost-model.md` — OV-19's decision on what personalisation costs: one shared note per
  video seeded by its first reader, then a personal pass per reader written from that note
  without the transcript. It covers the measured cost per reader, how the personal pass
  judged against today's single pass, what that didn't show, the rules a build has to keep,
  and how to run it again.
- `overview-quality.md`: what an overview is *for*, and what would make it better: the
  triage-against-comprehension fork that `open-questions.md` #6 puts, the ChatGPT editorial
  framework mapped onto the sections that already exist (and the two it silently deletes),
  what the Gemini conversation adds and the false premise its headline advice rests on, and
  what each proposed change costs against OV-92's measured baseline.
- `product-direction.md`: the layers, the library and the context engine: how much of the
  outside framing already exists here, the sentence in `mcp-connector.md` that has already
  half-decided the library-against-context-engine question, the profile that already learns
  and reaches one prompt section, why `similarTo` is not the connection primitive it looks
  like, and what is on the board for this already.
- `in-app-chat.md`: OV-267's measured case for chat about one overview: cost and quality per
  message for the full transcript, retrieved passages, and the overview plus passages, on GPT-6
  Luna and GPT-6.1 Sol, with caching. It covers per reader-month costs, why there is no retrieval
  and no shared chunk vectors (OV-295), our key on Luna with a message allowance per plan, chats as
  synced records, `list_chats`/`get_chat` under `overviews:read`, the proposed change to OV-235's
  exception test, and the build cards.
- `positioning.md`: how the owner explains the product, as raw material for marketing. It covers
  the question that comes up most (why not paste a transcript into Claude or ChatGPT?), the
  one-liner, the owner's answer in their own words, what to take from it for copy, who it's for
  as a hypothesis, and the caveats any copy has to keep. The store copy itself is in
  `store-listing.md`.
- `api.md` — the Fastify service itself: its shape, how a caller is identified, the two
  version numbers on the wire, the one error envelope, configuration, and how to run it.
- `analytics.md` — what a reader did, counted: analytics, logging and audit records told
  apart, why events go through our own API to PostHog, who is counted and what an event may
  carry, why only reader actions are events and everything else is a log, the overview and topic
  ids an event may carry, typing counted once it settles, the shared page counted without an
  account, adding one, the client's queue, and turning it on.
- `errors-and-logs.md` — what went wrong for a reader: `POST /api/errors` beside events, with
  or without an account, what an error may carry and how its message is redacted twice,
  source maps uploaded from each build and never served, the server's own 500s and crashes
  and the TTS service's reported beside them, the failing call's request id, the reporter
  both shells mount (what it catches, the trail of recent actions, its own queue sent before
  events), a database that won't open before the app mounts, the extension's service worker
  and the session copy it reads, how a capture's time split step by step sent from the
  device as a client timing, shipping the server's logs over OTLP to PostHog (or
  anywhere the `OTEL_*` variables name), the Slack alerts for new, reopened and spiking
  issues, what a log line may carry, and how to find a failure's server lines by request id.
- `server-side-transcripts.md` — the ladder's last rung, our own server fetching captions:
  the YouTube-ToS position, why there is a residential proxy and which one (Decodo, behind
  one URL), direct first and the proxy only on a bot check, transcripts as part of an
  overview behind a per-caller daily safety cap that counts only what was stored, the global
  proxy budget, both kept in Postgres, a server fetch kept only as the reader's own copy,
  the client rung and readiness, logs and spend, and turning it on.
- `deploy.md` — the API serving the web app, the one image, the one Fly machine beside
  Neon, secrets piped from Bitwarden, what a deploy does and what to check after, the TTS
  pool deployed from CI only when it changed, and how the extension gets its id, its server
  and its store zip.
- `spend.md` — what the project costs to run (OV-257): a nightly job reading each
  provider's own bill into one CSV a day in R2, which PostHog's warehouse reads; where each
  figure comes from, the environment and area of each row, not tracked never shown as zero,
  figures entered by hand in a variable because the repository is public, why spend is not
  an analytics event, what tracking it costs, and the secrets it needs.
- `unit-economics.md` — what each account costs to serve (OV-259): the daily cost tally per
  account by area and detail, failed attempts included, priced at list price where the app
  can and as a quantity where only the bill can, and what is still to build.
- `store-listing.md` — the other half of the extension's release: why the listing is
  unlisted, the store copy, a justification for every permission the manifest asks for, what
  the store is told about data and why, the five screenshots rendered from the real
  components, the four API credentials, and the CI job that submits each tagged release for
  review and reads the store back before saying it did.

## `conventions/` — how code gets written here, day to day

- `frontend-architecture-guide.md` — routing, state, and query conventions for the frontend, written for this project's real stack.
- `frontend-testing-guide.md` — the testing conventions built on top of that stack.
- `naming-conventions.md` — file and folder naming, authoritative for this repo.
- `backend-testing-guide.md` — the API's two test kinds, the in-process Postgres they run
  against, and the helpers that stand in for page objects.
- `tts-testing-guide.md` — the Python TTS service's two test kinds, split by whether they
  need the Kokoro model, and how CI caches the model rather than skipping them.
- `commenting.md` — near-zero comments, and how that differs from the general baseline in `reference/`.
- `lint-and-format.md` — Oxlint and Oxfmt from the root and in CI, why those two rather than
  Vite+, the line width, and every lint rule that is off with the reason it is.
- `local-dev.md` — the Nix dev shell and the Task menu: how to run the stack and the
  suites locally, and which Taskfile conventions are used and why.
- `versioning.md` — the one semver number for people, the two integer versions for
  machines it must not be confused with, what patch, minor and major mean before `1.0.0`,
  and when a bump is needed at all.
- `secrets.md` — the secret manager is the only place a value exists: the committed
  template and the one command that renders it, `run --` for one-off commands, the
  gitleaks hook, the Claude Code guard and what it honestly covers, and which parts of
  the larger pattern were left out for one person.

## `features/` — feature-specific design, one file per feature

- `feedback.md` — OV-185: a signed-in reader's feedback, from the account menu or an overview's
  menu, stored in our own database with emails and key-like strings redacted, counted in
  PostHog without its words, deleted with the account, and triaged by Claude against the board.
- `byo-providers.md` — generation on a key from any of six providers: what was checked
  against their live APIs first, one adapter per provider behind one interface, the single
  JSON Schema five of them take and the words the sixth gets instead, model lists fetched
  with the reader's own key and the floor under them, a key per device against a choice that
  syncs and the dead end that creates, what Chrome has to be asked for and when, and the
  settings migration it needed.
- `overview-generation-decisions.md` — the overview format's prompt composability, verdict-scale, novelty-retrieval, and topic decisions, with the reasoning.
- `novelty-scale.md` — the verdict's three novelty levels and the What stands out line:
  judged against the field rather than the reader's library, what the basis sentence
  admits, and how overviews and shares from the old scale were carried over.
- `overview-redesign.md` — what the editorial redesign changed, what it deliberately left out, and where the build departs from the design file.
- `stone-theme.md` — the stone reskin: two oranges and what each is for, three pills, the raised tile, the hero's own field, and what the design file draws that was left out.
- `chapters.md` — the reader's third tab: chapters as a structural prompt section timed
  from the transcript, why the model names a segment and never a time, what a range does
  on each surface, and how a chapter opens the transcript at its start.
- `dubious-reasons.md` — why a note is dubious: the claims behind the flag, each with
  its basis, a reason and its moment in the video; the flag derived from them, notes from
  before saying so, and the panel the flag opens under the byline.
- `article-extraction.md` — reading an article out of a web page: the permissions, the
  on-demand script, what counts as an article, and the failures it names.
- `article-panel.md` — making an overview of an article from the panel: Create, Chrome's box,
  right-click, the failures, duplicates, regenerating, and links that move the page.
- `connections.md` — connections between ideas, measured (OV-218, with OV-217 and OV-350): what
  candidates by embedding and `similarTo` are worth, why a true but obvious link isn't worth
  showing and no model could tell them apart, and the library and project questions that
  replaced a list of connections, with their cost.
- `search-by-meaning.md` — finding overviews by what they are about: the claim as the unit,
  why OpenAI's small embedding model won the spike against two self-hosted ones, embeddings kept
  beside the library and keyed to the record's rev, a worker that is woken rather than polled,
  word matches first and the closest few by meaning after, the route the app calls, and why no
  search ever crosses accounts.
- `transcript-search.md` — finding words said in a transcript but not in its overview: the
  server search over chat's minute index, phrases and one-minute words, code-cut snippets and
  moments, the `search_transcripts` tool, and `get_transcript` read in parts.
- `pasted-article-links.md` — our server fetching a pasted link: what it will and won't reach, and
  what the field says.
- `podcast-links.md` — an Apple, Spotify or show-page link turned into one episode of its show's
  feed: Apple's directory, Spotify's public page, matching strictly, reading a feed as it arrives.
- `podcast-transcripts.md` — where a podcast episode's words come from: the feed's transcript tag in
  five formats or the show's YouTube channel, fetched for each reader; only where they were found is
  shared (OV-297).
- `podcast-on-youtube.md` — finding a podcast episode on its show's YouTube channel: by title and
  length, by description when retitled, the episode's own words, and how sure a match is.
- `speech-to-text.md` — transcribing an episode no transcript exists for: the harness that scores
  models in code, why the host's transcript flattered Whisper, Whisper Turbo on Modal's serverless
  GPUs at about a cent an hour of audio, and how long a reader waits for a card (OV-305).
- `podcast-notes.md` — a podcast episode's note: the video note in a podcast's words, Listen to it
  anyway forked, no recipe note, videos held unchanged by a golden test, and why the kind joins
  `Source` only with the screens.
- `podcast-screens.md` — what a reader sees of an episode: the way out to the link they shared, the
  head's square art, the Podcast chip, and the episode's own player in the note, which every time
  jumps, with the line that says a jump may land early.
- `article-notes.md` — the note forked for articles: read it anyway, chapters without times,
  positions as numbered paragraphs, and why no article text was kept before OV-432.
- `article-text.md` — the page's text kept as the reader's own copy (OV-432): numbered paragraphs
  with their kinds, beside transcripts, never shared, gone with the overview and the account.
- `article-resources.md` — the links an article makes: which extraction keeps, how the model
  names up to five with why and code copies them, what is stored, and how the note shows them.
- `follow-up-questions.md` — up to nine questions at the foot of every new overview, shown three
  at a time and fitted to the reader, for their own assistant: how they're written, kept off shared links, and what's built.
- `recipe-notes.md` — a recipe page's note: what code reads from the page, which pages count as a
  recipe, the summary, servings and units, copy and print, each list read aloud, and sharing.
- `source-steps.md` — the steps a source gives, carried whole and from it alone: what counts as a
  step, why it is not How to apply, dubious steps kept, and how it is measured.
- `chat-read-aloud.md` — reading a chat answer aloud in the reader's narration voice: the
  speech version of an answer (code, tables, links and marks never read as shown), sentence
  by sentence, each pointing at where it is shown; the live lane and the player to follow.
- `audio-player.md` — the reader's bar playing narration: one player in the app shell,
  asking whether narration exists without making any, every state the design draws, the
  pacer marked as the pacer, the mini-player, iOS and the lock screen, and the Plus prompt
  it retired.
- `mcp-connector.md` — connecting Claude and other assistants to a reader's account: the
  OAuth 2.1 server beside magic-link sign-in, why an assistant's tokens are never sessions,
  the plan checked on every request, rotating refresh tokens, the three slices, the read
  and write scopes, and the one tool that writes, marking overviews read or favourite.
- `narration-voice.md` — choosing the voice notes are narrated in: the shortlist of 15, one
  sample of the same passage per voice made on deploy and cleared 30 days after it is
  superseded, the choice saved on pick, and older notes that keep their voice until
  re-recorded.
- `playlists.md` — following a public or unlisted YouTube playlist by pasting its link: what
  a paste field does with each kind of link, reading a playlist through our server and
  telling a private one from a missing one, the preview and its estimate counted in code,
  followed playlists synced and what each device has seen kept on it, checking on opening,
  Settings › YouTube playlists, unfollowing, and the From line an overview keeps.
- `followed-feeds.md` — following a podcast, a blog or a YouTube channel by its feed (OV-219):
  the decisions taken with the owner, reading RSS and Atom with each entry's own kind, when
  reading may stop early, the feed's label, finding a site's feed, and what 22 real feeds
  showed.
- `projects.md` — what the reader is working on, built for their assistant to use: a name, a
  purpose line and a set of overviews; membership as one synced record per project and
  overview with a dated removal and a merge that commutes; deleting a project or an overview
  takes its members with it; the decisions taken on OV-168.
- `chats.md` — chat about one overview, as records (OV-308): one synced `chat` record per
  conversation, written by the server, with citations worked out by code; a reader deletes a
  conversation; an overview's chats go with it and survive its regeneration.
- `suggested-questions.md` — questions on the Ask page that rest on two overviews whose
  ideas connect (OV-350): one synced `suggestedQuestion` record each, written by the server;
  what became of it (shown, asked, dismissed, glad or obvious) through a merge that
  commutes; swept with either overview, its project, or an overview leaving the project.
- `kept-links.md` — sources before their overview (OV-358): the synced `capture` record, kept
  as a link while our server or the extension is in the way, or saved with its transcript
  once the month's overviews are made; one live item per source, becoming an overview under
  the same id, its transcript kept on the server, and the monthly save limit counted there.
- `capture-queue.md` — the videos waiting to become overviews, one queue synced to every
  device (OV-358) and claimed so each is made once: made one at a time, oldest first, while
  the app is open; the library's queue group, the queue page and
  the strip's seven states; what needs attention and why; waiting without a key; and
  waiting at a limit, with the reason and resume time and no dead Try again.
- `one-overview-per-video.md` — an account holds one overview per video, everywhere: the
  server refusing a second and naming the first, the generated `video_id` column and its
  unique index, the one-off fold of duplicates run inside the migration, the merge rules
  the server and both clients share, the client folding its losing copy after pulling the
  winner, and the dialog not generating a video the library already holds.
- `capture-reason.md` — the optional "why you saved it": asked for while the overview is
  being made rather than before, read back as one line above the premise, edited in place
  from the ⋯ menu, and why the prompt never sees it.
- `error-state.md` — design turn 19's one dead-end screen: the six cases it serves, why the
  way out is the caller's to name rather than a fixed pair, and where the build departs from
  the design file.
- `back-within-reach.md` — on a phone the bar's brand slot becomes `← All overviews` once
  the head has scrolled under it, how the hand-off moves, and why both links go back in
  history when the library is behind them.
- `fade-under-the-bar.md` — content dissolves over 16px of `--ground` as it passes under the
  sticky chrome: why only the lowest band in a stack carries it, the one rule that picks
  that band, and why the fade rides the scroll rather than a timer.
- `page-transitions.md` — `PageLink` as the one way a navigation asks for design 9c's pane
  transition, the row's thumbnail carrying across into the note's head, why a pop is animated
  by replay rather than a flag, and which navigations were deliberately left plain.
- `extension-panel.md` — why the side panel is one video rather than a small library:
  the layout seam, its three screens, what it drops, and what `Open in web app` waits for.
- `following-playback.md` — how the transcript follows the video, what now touches the
  YouTube page and how little, and why the follow scroll is the one movement that isn't
  eased.
- `injected-button.md` — the Overview button in YouTube's own action row: why it wears
  their pill, where each of its four states gets its facts, and the three-document
  conversation behind it.
- `library-view.md` — the list opens on unread or as the reader left it, per account and
  device: saved views, URL wins, Reset and Show all, caught up, and the reader stepping
  through the same view.
- `library-row-images.md` — the image on a library row at every width: the banner card below
  30rem, the scaling thumbnail above, why 30rem and why rem, the length on the image, and
  the icon-only actions, their motion and the saved chip's place below 48rem.
- `library-filters.md` — Kind and Source split apart, Added, No topic and several values per
  group: how a source is named from its domain on the device, the URL, the saved view and
  the counts.
- `bottom-sheets.md` — one sheet behaviour on every phone: the spring in, the fall out, the
  handle that drags to close or to full height, ×, Escape and focus, and what each sheet is
  on a wider screen.
- `navigation.md` — Overviews, Projects and Ask as the top-level pages: the masthead on wide
  screens and phones, the sidebar's projects, topics, queue and time saved, when it opens and
  how `[` hides it, and where each of those goes without it.
- `library-sort.md` — the sort pill's three orders and why verdict isn't one, where a
  record with no date or title lands, why the order is in the URL but isn't a filter, and
  what doesn't follow it yet.
- `source-identity.md` — what identifies an overview's subject once it need not be a YouTube
  video: the `Source` union, the one `sourceKey` string every store uses, and why YouTube's
  key stays unprefixed.
- `sharing.md` — sharing an overview with a link: why it is a snapshot rather than a live
  view, what a shared copy carries and what it never does, why the server rebuilds the copy
  rather than trusting the client's, the link that stays stopped once stopped, why Fastify
  writes the document and the app renders it, the card image drawn per request and measured
  by the renderer that draws it, how a visitor hears the copy's own narration without an
  account, and the intent that survives making one.
- `tag-reuse.md` — one tag vocabulary per library: the model offered the reader's 60 most used
  tags, spelling and singular or plural folded in code onto tags that exist, aliases for merged
  and deleted tags kept in Settings, merges that rewrite the notes, and the one-off re-tag.
- `time-saved.md` — the running total of time saved by reading instead of watching: how it
  is counted and what it leaves out, the rolling figure and its breakdown, the "Saved you"
  moment, and the ten milestones with the rules for when each shows, stored on the account.
- `tiktok-links.md` — a TikTok link turned into one video and its words: the extension reading the
  reader's own tab, ScrapeCreators everywhere else, TikTok's auto-captions as the transcript,
  failures by name, cost, and the terms question (OV-130).
- `social-posts.md` — an Instagram or Facebook link turned into a post through ScrapeCreators: the
  whole description for video, photo and text posts, a Facebook video's captions, transcribing a video, and
  never the comments.
- `appearance.md` — Settings › Appearance: the theme and the eight accent colours on the
  account, what each role must clear and the test that holds it, why failure is a fixed
  `--alert`, the script that stops a flash, the signed-out rule, and where the logo follows
  the accent and where it can't.
- `settings.md` — Settings as a short list of sections: which sections exist and when each
  is hidden, the value each row shows, two panes on a wide screen and a list then a page on
  a phone or in the panel, and where new sections go.
- `onboarding.md` — OV-46: onboarding inside the first overview, the starter topics and their
  descriptions, what each of its stacked PRs settled, and since OV-163 the account made before
  the overview is written: the run living in one tab above the router, and the move running again.
- `onboarding-foot.md` — OV-210: Continue never scrolls off a step. One scroll area under the
  brand row, the foot pinned on every step with OV-166's fade mirrored, the stepper stuck at
  the top, the preview held still, and the foot standing aside for the keyboard.
- `personalisation.md` — what an overview is made for: the reader context and section
  switches sent with every run, why reader context has no field yet, Settings ›
  Personalisation, and why a section switched off is left out of the prompt rather than
  hidden.
- `plus-upsell.md` — the three places Plus is sold, why the plan is a local placeholder,
  and why Settings has no upgrade button.
- `reading-position.md` — the transcript tab opening where you had got to, per video:
  why it remembers a block's time rather than a scroll offset, why it lives in
  `localStorage`, and how a restored position takes precedence over the player.
- `record-migrations.md` — the versioned-record design that replaces reading stored records
  unvalidated: two version numbers doing two jobs, why migration happens on read rather than
  in the upgrade transaction, and why an unreadable record is quarantined rather than dropped.
  Built, apart from the screens that need a server to fire them.
- `shared-transcript-cache.md` — retired by OV-295 (each account keeps its own copy); kept for
  how the cache worked: read by anyone, served once two accounts fetched the same words, and
  why it was taken out after the terms review.
- `sync-api.md` — the server half of the sync engine: one table over every kind, the four
  numbers on a row and who owns each, why a merge migrates first, tombstones, and the feed.
- `sync-client.md` — the client half: the outbox written in the same transaction as each
  write and why it carries the change rather than the record, enrolment, one cycle's order,
  which refusals stop it and which park one write, pending writes rebased over a pull, and
  the three screens.
- `account-changes.md` — changing the name and the email on an account: a code to the
  current address first, a code to the new one, the old address's notice with a seven-day
  link that moves the account back and ends every session
- `account-deletion.md` — deleting an account from Settings: the same code as the email
  change first, one transaction and the three steps after it, the audit row that says how
  each ended and the by-hand retry, why shared links go and narration is re-made, what the
  shared cache keeps, and what the device drops once the library is closed
- `account-libraries.md` — each account's library on the device: a database per account
  beside the no-account one, why the app swaps libraries in place and never syncs the one
  being left, sign-out that syncs first, never blocks and says what it couldn't send, what
  signed out looks like (the strips, the empty library, opening, Settings), the move on
  sign-in (one overview per video, the account's copy kept, finished by running again) and
  what it tells the reader, sign-out and the move counted, and installs already signed in.
- `analytics-consent.md` — asking a reader without an account about analytics: the three
  tiers, onboarding's screen as the only place it's asked, the consent record and the
  anonymous id kept only after a yes and dropped at sign-in, what happens when what is
  counted grows, and what of OV-62 is not built yet.
- `legal-pages.md` — `/privacy` and `/terms`: the one layout both share, why they sit inside
  the shell with a date that is not the build stamp, which doc or code backs each claim the
  policy makes, the two places it says what is true rather than what was decided, and the
  identity, law and age decisions the review has to confirm, the trigger list every card is
  checked against, and the revision log of both texts.
- `sign-in.md` — magic-link sign-in: why the link is spent by a POST from the page and
  carries its token in the fragment, the cookie the web app gets and the code the
  extension exchanges for its bearer, why the tab that opened an extension link stays
  signed out, and the mailer with the log behind it in development.
- `sync-metadata.md` — the one field every synced record carries so that it can say when it
  last changed: why a date is insurance rather than mechanism, why it is the only piece that
  cannot be backfilled, which three numbers a synced record ends up carrying and which of them
  the server owns, and why transcripts are the store that gets none.
- `topic-filing.md` — how topics get made and assigned: the rail's New topic modal, and the
  single overview's topic editor.
- `transcript-retrieval.md` — why retrieval is a ladder of sources rather than a provider,
  what each rung costs, how a failure decides whether the next one is worth asking, and
  what `generated` actually means.
- `transcript-storage.md` — why a transcript is keyed by video rather than by note, how its
  captions are merged into readable blocks, and what the reader's tab does with the timings.
- `tts-pre-rendered-speech.md` — a designed and measured feature that was not built.
- `watching-detection.md` — how the side panel learns which video is in front of it, why it
  offers that link rather than filling it in over the top of yours, and where the line
  between fetching captions automatically and writing an overview on request sits.

## `reference/` — external background material, not all of it specific to this repo

Brought in from elsewhere rather than written for this project. Read each file's
own framing before treating it as a rule: some is generic and immediately
usable (`accessibility-checklist.md`, everything under `ai/`), and where a file
under `coding-conventions/` conflicted with a decision already made here
(state management, file layout), it's been trimmed to only what's still
relevant and points back to the doc that actually governs this repo.

Two of its files are not generic at all. They are conversations the owner had elsewhere
about this product, saved unedited on 7 Nov 2026 so the thinking survives the session that
read it. Both argue with decisions already taken here, and both carry unverified numbers:

- `chatgpt-overview-quality-and-context.md`: one editorial framework at three depths, the
  significance-over-sequence rule, evidence and attribution, a completeness checklist,
  Explore further on demand, and the closing argument that the product is a personal context
  layer rather than a summariser. Read with `architecture/overview-quality.md` and
  `architecture/product-direction.md`, which say which parts are new here.
- `gemini-longform-podcast-pipeline.md`: podcast and long-form ingestion, transcript
  acquisition, pricing. Most of it is either already decided here with better numbers
  (`architecture/tiers.md`, `cost-model.md`, OV-106) or rests on a premise about this build
  that is false. `architecture/overview-quality.md` says which is which.
