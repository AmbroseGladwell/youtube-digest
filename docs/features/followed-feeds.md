# Following feeds

Card: OV-219. Decided with the owner on 27 Nov 2026.

A reader follows a podcast, a blog or newsletter, or a YouTube channel, by pasting its link,
as with a YouTube playlist (`playlists.md`, "Pasting a link"). New items arrive in the queue as
`kept` captures (`kept-links.md`), waiting for the reader in *Waiting for you*
(`capture-queue.md`, "Waiting on a pace"). Nothing is fetched, transcribed or written until
the reader chooses one, and then it's made like any other link of its kind and counts once.

**Built so far:** reading a feed (slice 1); the stored copy, the limits and the two routes
(slice 2); the synced follow record and a capture's feed (slice 3, server and sync); the
check on opening that fills the queue (slice 3, the device); one queue for playlists and feeds,
making each kind, and the daily paces (slice 3, making). The screens follow in later slices of
the same card.

## Decisions

- **Our server reads feeds**, never the reader's device. One stored copy of each feed serves
  every follower, read again at most every 30 minutes, and only when a follower opens the
  app. A feed none of its followers open is never fetched.
- **An entry carries only what the feed gives:** title, link, date, length, artwork and a
  short description. No premise, no transcript, no model call.
- **Entries don't count against the save limit** (`kept-links.md`, "The save limit"). Each
  source keeps its newest entries waiting, up to a cap. When a new one arrives and the cap is
  full, the oldest unmade one drops off. Never dropped: an entry the reader has chosen or
  that is being made.
- **The default pace for a feed is *Only when I choose*.** Every other pace is offered, as for
  playlists.
- **Every kind is named in words:** YouTube playlist (unchanged, `followedPlaylist`), YouTube
  channel, Podcast, Blog. A newsletter with a feed is a Blog.
- **50 feeds followed, on every plan.** Following costs nothing; making an overview is what
  the month's allowance counts. Playlists have no limit, and keep none.
- Following starts from a pasted link in Create, and in the side panel from Settings.

## Reading a feed

`readFeedItems` (`apps/api/src/feeds/`) reads RSS 2.0, RSS 1.0 and Atom as the bytes
arrive, with htmlparser2 in XML mode as `readFeedEpisode` does (`podcast-links.md`, "Reading a
feed"). It gives the feed's title, site and image, and its newest entries, each with an id
(the guid or Atom id, else its link), a kind, a title, its page, date, length, audio file,
YouTube video id, image and a description of at most 2,000 characters. A long post's full
text is never kept: the description is taken from the short fields first
(`description`, `summary`, `itunes:summary`, `media:description`), and from the full content
only when there is nothing shorter, and then cut.

An entry with nothing to open (no page, no audio, no video) is left out. A document whose
first element isn't `rss`, `rdf:RDF` or `feed` is `notAFeed`.

**When reading may stop early.** Most feeds list the newest first, and podcast feeds run to
megabytes, so reading stops as soon as it can:

- once it holds the most entries asked for, while the entries so far have come newest first;
- at an entry already held, if it's no older than the newest entry held
  (`newestKnownAt`) and the entries so far have come newest first.

A feed that lists the oldest first, or an older held entry met before newer ones, is read
to the end (within the byte cap), and the newest entries are the ones kept.

## Kinds

**Each entry has its own kind,** decided by what it carries:

| Carries | Kind | Made as |
|---|---|---|
| a YouTube video id (`yt:videoId`, or a `youtube.com/watch` link) | `video` | a YouTube overview |
| an audio file (an `enclosure`, Atom `rel="enclosure"` or `media:content` that is `audio/*`, or an audio file name with no type) | `episode` | a podcast overview |
| anything else with a page | `article` | an article overview |

An image enclosure is never audio: Substack and Cloudflare attach a JPEG or PNG to every
post.

**A feed's label is its main kind** (`feedKindOf`): a YouTube channel's own feed
(`youtube.com/feeds/videos.xml?channel_id=…`) is a YouTube channel; a feed that is at least
half episodes is a Podcast; anything else is a Blog. A newsletter that mixes episodes and
posts still makes each entry as its own kind.

## The stored copy

`feeds` (V0052) holds one row per feed address: its label, title, site and image, its newest
50 entries, the `ETag` and `Last-Modified` it last sent, when it was last fetched and last
checked, and how it has been failing. **It has no column for an account, a session or a
reader, and must never have one**: a test holds that. Who follows a feed is the follower's
own synced record, in a later slice.

`createFeedReader` answers for a feed address (`apps/api/src/feeds/`):

| The row | Answer (`freshness`) | Fetches |
|---|---|---|
| fetched under 30 minutes ago | `stored` | nothing |
| gone | `gone` | nothing, ever again |
| failing, before its next try | `failing`, the last good copy | nothing |
| none, or older, and within our limits | `read` | the feed, asking only for what changed |
| older, and over our limits | `stored`, the last good copy | nothing |
| none, and over our limits | failed, `busy` | nothing |

Every answer marks the row checked. A fetch that comes back `304` keeps the entries and moves
the fetched time on. A fetch with entries puts the new ones on top of the stored ones,
newest first, held to 50, and labels the feed again from them (`feedKindOf`).

**Failing.** Each failure waits twice as long as the last before the next try, from 30
minutes up to a day, or longer if the publisher's `Retry-After` asks for it (up to a day). A
`410 Gone`, or seven days of failing, marks the feed gone, and it is never fetched again.
The answer carries the last good copy, so a follower still sees what was there.

**Forgetting.** At most once an hour, a read deletes the rows no follower has checked for 90
days, logged as `api.feeds.forgotten` with the count.

## Load and spend

Feeds are read only when a follower asks, never on a schedule, so a feed none of its
followers opens costs nothing. Beyond the 30-minute stored copy, `FEED_LIMITS` holds:

- **One fetch per feed at a time.** Followers asking for the same feed while it is being
  fetched share that one fetch.
- **At most 16 fetches at once, and 4 to one host**, waiting up to 10 seconds for a slot.
  YouTube is one host, so a reader following 20 channels has them read four at a time.
- **At most 3,000 fetches an hour** on each machine. Past it, the stored copy answers.
- **At most 20MB of a feed and 2MB of a page** are read.
- Our own User-Agent, `FEED_USER_AGENT`, says it is a feed reader and where it's from.

The limits are in memory on each machine, like the rate limits (`api.md`, "Rate limits"),
so two machines during a deploy can briefly fetch twice as much.

## The routes

Both are signed in only, and never log the link, the feed or an entry (`api.feeds.read`,
`api.feeds.lookedUp`).

- `POST /api/feeds/lookup` `{ url }`: a pasted link to preview. A YouTube channel's
  `/channel/UC…` link reads its own feed straight away. Any other link is read as a feed, and
  if it isn't one, as a page whose feed link is read instead (`noFeedOnPage` if it names
  none). Answers a `FeedRead`. 60 an hour per account.
- `POST /api/feeds/check` `{ feedUrls }`: up to 50 followed feeds, each answered once, in the
  order asked, four at a time. 30 an hour per account.

**A podcast's show link** (`showFeedOf`, `createShowFeedFinder` beside the podcast reader) is
tried first:

- an Apple show link (`podcasts.apple.com/…/id42`, no `?i=`) reads Apple's directory for the
  show's feed;
- a Spotify show link (`open.spotify.com/show/…`) reads the show's name from its page
  (`og:title`), then takes a show of exactly that name from Podcast Index, then Apple's
  directory, as an episode link does;
- a show with no public feed, a Spotify exclusive most likely, answers `noPublicFeed`; a
  directory or page that doesn't answer, `unreachable`. Logged as `via: "show"`.

A YouTube `@handle` or `/c/` link is read as a page, whose head names the channel's feed;
whether YouTube serves that page to our server is still to check against production.

## Following

A followed feed is a synced record of its own kind, `followedFeed` (`FollowedFeed`,
followed-feed schema 1, `CLIENT_VERSION` 33, V0053, IndexedDB version 11), so every
signed-in device follows the same feeds. It holds the feed's address, its label (`kind`),
title, site and image as last read, when it was followed, its pace, its order and
`unavailable` (`gone`) once a check finds the feed gone for good.

- **Its id is the SHA-256 of the feed's address** (`feedIdOf`, hex). Two devices following
  one feed write one record, and the second is told to replace it rather than follow twice,
  as a playlist's natural id does. A hash rather than the address itself, because a route's
  parameter is capped at 100 characters and feed addresses run longer. The server refuses an
  id that isn't the hash of the record's `feedUrl`.
- **The pace** is a playlist's (`PlaylistPace`), defaulting to *Only when I choose*
  (`DEFAULT_FEED_PACE`). **The order** is *Newest first* (`DEFAULT_FEED_ORDER`) or *Oldest
  first*: a feed has no order of its own to keep, and since a source keeps its newest
  entries, newest first is the default.
- `POST /api/followed-feeds` writes it whole, create-only without `If-Match` and replace with
  it; `DELETE /api/followed-feeds/:id` tombstones it. A client before version 33 is never
  sent one (`sync-api.md`, "A kind a client was built before").
- **50 feeds** (`MOST_FEEDS_FOLLOWED`). Following one more is refused with
  `409 feed_limit_reached` and the limit, counted under the account's lock so two follows at
  once can't both pass (`countsLive` on the write). A feed already followed can still change,
  and unfollowing frees a place. The app stops at the limit first, so the refusal is a
  device that didn't: its push is `superseded` and its follow forgotten
  (`api.feeds.followLimitReached`).
- What a device has seen of a feed is its own, never synced (`FollowedFeedCheck`, the
  `feedChecks` store), as a playlist's is.
- **Another device unfollowing** takes this device's check, and the feed's entries still
  waiting, with it when the tombstone is pulled (`IndexedDbSyncStorage.applyChanges`).
  Entries being made, or needing attention, stay.

## Entries

An entry waiting for the reader is a `kept` capture (`kept-links.md`) with `keptFrom: "feed"`,
`waitingFor: "turn"` and `fromFeed`, the feed's id, label and title (`FeedOrigin`, capture
schema 2). Like `fromPlaylist`, it is on the capture so it outlives unfollowing. A client
before version 33 holds a capture written at schema 2 as one it can't read yet, until it
updates (`record-migrations.md`).

## Checking on opening

Each time the app opens, signed in, every followed feed is asked about once, in one
`POST /api/feeds/check`, including one that arrives with a pull after opening (`useFeedCheck`,
`checkFollowedFeeds`). Signed out, nothing is checked. For each feed our server answers:

- **What's new** is what this device hasn't seen (`FollowedFeedCheck`, `newFeedEntries`), as
  for a playlist. A device checking a feed it has never checked, one followed on another
  device, takes what came out after the feed was followed, and marks everything seen.
- **Never twice.** An entry whose source the library or any capture already holds is left
  out: its key is the one its overview will have (`feedEntrySourceKey`): a video's bare id,
  `podcast:` and the hash of the feed and guid for an episode, `web:` and the hash of the page
  for a post. An entry with nothing to make (a video with no id, a post with no page) is left
  out too. Two devices that keep the same entry before syncing fold into one on the server
  (`kept-links.md`, "One live item per source").
- **The newest 20** (`MOST_WAITING_PER_FEED`, `keptNewest`). New and waiting entries are put
  newest first by the feed's date, and only the first 20 are kept: older arrivals aren't
  written, and older waiting ones are removed. An entry the reader chose, or one that failed,
  is never removed and doesn't count. How many went is the `feedEntriesDropped` client
  warning.
- **The record follows the feed.** A changed label, title, site or image is written back for
  every device, and so is `unavailable: "gone"` when our copy says the feed is gone, or `null`
  when it reads again.
- **Failing.** A feed that fails (`busy`, `unreachable`, …), or a check that fails whole, is
  the `feedCheckFailed` client warning, and nothing is written.

**Entries are never made as kept links.** Every other kept capture without a playlist is a
kept link, made as soon as it can be (`kept-links.md`, "Kept links"), so a feed's entries are
left out of kept links (`keptLinksQuery`). They're the queue's, below.

**An entry's key.** An episode with no guid is named by its audio file, as the podcast reader
names it (`feedItemGuid`), so the two readers agree on its key. An episode also keeps its feed
and guid on the capture (`source`, a `PodcastSource`), which is what it's read again by.

## One queue

A feed's entries wait in the same queue as a playlist's videos (`capture-queue.md`). A queued
entry has either `fromPlaylist` or `fromFeed` (`QueuedCapture`), and `queueOriginOf` gives the
queue the one id and title it groups, paces and orders them by. So a feed's pace and order work
as a playlist's do: *Up to 5 a day* and *Up to 1 a day* make that many of a feed's entries a day
by themselves, *As they come* makes them all, and *Only when I choose* makes none until chosen;
Make now and Choose → Make N now work across playlists and feeds. "Made today" counts a feed's
overviews by the feed (`madeTodayByPlaylist`, `Overview.fromFeed`). Clear queue clears a feed's
waiting entries too.

## Waiting for you

Design: "OV-219 2 Waiting in the Queue" (219e–219h).

On the Queue page, what waits for the reader (*Only when I choose*, a feed's or a playlist's)
is one group, `WaitingForYou`: "Waiting for you · N", "Made only when you choose them. They use
none of your allowance until then.", and a line on when feeds were checked
(`feedsCheckedLine`): "Feeds checked when you opened the app, 2 minutes ago.", or, when any feed
was answered from our stored copy, "Feeds last read 25 minutes ago, from our copy. Newer ones may
be waiting." Then one heading per source (`waitingSources`):

- **A button that folds** (`aria-expanded`), with the artwork (round for a channel; the kind's
  icon on a tile when there's none or it won't load), the title, and "Podcast · Only when I
  choose · 7 waiting" with a "2 new" chip. Its name says the kind, the count, how many are new and
  whether it's gone. With three or more sources they start folded; with one or two, open. Which
  are open is this device's own (`waitingForYouStorage`, in `localStorage` per account).
- **New since you last looked**, then **Earlier**, as labelled rules. What's new is what was
  queued since this device last showed that source, which it notes on leaving the page. Three
  show, then "Show N more".
- **Each entry**: its thumbnail, its title (two lines, then cut), "Episode · 24 Nov · 58 min ·
  Waiting for you", **Make now** ("Make now: title") and × ("Remove title"). On a phone Make now
  drops under the text.
- **The cap**, once this device's checks have dropped any: "Keeps its newest 20. N older ones
  dropped off." (`FollowedFeedCheck.dropped`).
- **A gone feed**, in warning ink: "Blog · gone: the site removed its feed. These can still be
  made."
- **Choosing** works across sources: a checkbox on every entry, and "Choose all N" on each
  heading.

The per-entry "Needs transcribing: uses about …" line waits for a way to know an episode has no
transcript before anything runs; today an episode only learns that when it's made.

**The nav's Queue item** (219h) counts only what will be made, plus what needs attention
(`useQueueCount`): what waits for the reader isn't counted. While anything waits for them, a muted
line under the item says "23 waiting for you", and the item's name includes it; with only waiting
entries, the line alone. On a phone, the line under the search row says the same.

## Making an entry

`useQueuedMaker` makes each entry its own way (`queuedKindOf`):

| The entry | Made |
|---|---|
| a YouTube video | from its link, as a playlist's video is |
| an episode | read again by its feed and guid (`POST /api/podcasts/read` `{ feedUrl, guid }`), then as any episode |
| a post | read on our server (`POST /api/articles/read`), on every surface |

**Transcribing only when chosen.** An episode whose words can't be found otherwise needs
transcribing, which uses the reader's hours. Made by a pace, it isn't transcribed: it stops at
`needsTranscribing` ("This episode needs transcribing, which uses your hours. Make it now to
transcribe it.") and waits for the reader. Made because the reader chose it, it's transcribed.

**The overview names the feed** (`Overview.fromFeed`, the feed's id, label and title; overview
schema 20, `CLIENT_VERSION` 34), for the From line, as `fromPlaylist` names a playlist. It
survives unfollowing and a regeneration, and a shared copy never carries it.

## Settings › Following

Design: "OV-219 3 Settings and the From Line" (219i–219k). One page for everything followed,
`FollowingSection` at `/settings/following`; `/settings/playlists` redirects to it.

- **The field** takes any link. A playlist link opens the playlist preview; any other link
  opens the feed preview (`FeedFollowFlow`, "‹ Following" on the panel), which says when it
  can't be followed, and offers *Make an overview of it* when a page names no feed. Text that
  isn't a link, or a single video, is refused in place: "That link isn't something we can
  follow. Paste a podcast, a YouTube channel, a blog's address or its feed."
- **The count**: "Following 12 of 50 feeds · playlists don't count".
- **Sections** Podcasts, YouTube channels, Blogs, then YouTube playlists, each "Podcasts · 5",
  shown only when not empty.
- **A feed's row** (`FollowedFeedRow`): artwork, the title linked to the site, "Podcast ·
  historyshow.example · 4 made", "7 waiting · checked 4 minutes ago on this device", the pace
  and order pills (the menu's lines are `paceMenuLine`), and Unfollow. Wide enough, one line;
  narrower than 40rem (a container query on the list, so the Settings column, a phone and 400%
  zoom alike), the pills drop under the text.
- **Unfollow asks once, inline**: "Unfollow The History Show? The 7 waiting go. Overviews you
  made stay." Its waiting entries leave the queue; overviews keep their From line.
- **Gone**, in warning ink: "Gone: slowmoney.example no longer has a feed, so nothing new will
  arrive.", with only Unfollow.
- **Empty**: "Follow what you never quite get to.", and a line per kind on what to paste.

The 50-feed refusal in Create now offers **Open Settings**, which opens this page.

**The overview's From line** (`FeedFromLine`, 219k): the kind's icon, "From **The History
Show** podcast · Manage" (blog, YouTube channel). Manage only while the feed is followed.

**The pace menu's copy** (219l) is one set for every kind, in the source's own noun
(`paceMenuLine`), and a playlist's pace menu uses it too when nothing waits; with videos waiting,
it still says what the change does to them.

Events: `feeds.settings.paceChanged` / `orderChanged` / `unfollowed` and
`feeds.fromLine.manageChosen`, each with `plan`; never a feed URL or title.

## Digests

OV-433. Many newsletters are digests: an issue is a run of short blurbs, each summarising an
article elsewhere and linking to it. Made whole, an issue becomes key points of summaries, a
remove from every source. So the server splits a digest issue into its stories when it reads the
feed (`digestStories`, called from `createFeedReader`). Each story is an ordinary article entry:
the headline as its title, the link to the original as its page (tracking parameters dropped),
the blurb as its description, and the issue's date. Its id is the issue's with `#n`, and
`fromIssue` names the issue, so a split issue counts as known and is never read or split again.
Making a story reads the original article, as for any post.

Decided with the owner (29 Nov 2026): **stories only**, the issue isn't offered whole as well;
**the cap stays 20**, about two issues of a daily digest, since digests go stale fast; **no
Design round**, a story is an ordinary entry under the feed's heading.

**Spotting a digest, in code.** A story starts at a *lead link*: a link that opens its block (a
heading or paragraph, with nothing but an emoji before it) with at least three words of
headline, and runs to the next one. An issue is a digest when it has at least 6 stories of 15
to 250 words, holding at least 45% of its words. Links to the newsletter's own pages don't count,
except its redirects (`/link/…`, `/click/…`), nor do links to social sites, sign-up forms and the
like. A block marked "(Sponsor)", "Sponsored by", "Presented by" or "In partnership with" is left
out.

Measured on 29 Nov 2026 against public feeds: 20 digest issues from four newsletters (a daily
tech digest read from its pages, a daily AI newsletter on a hosted platform, and two weeklies
that send every link through their own redirect) and 88 posts from eleven blogs and newsletters,
link-heavy essays and link blogs among them. Digests held 9 to 18 stories with 54% to 99% of
their words in them; 19 of the 20 split. Ordinary posts held at most 3 stories, apart from one
roundup of reader essays (18 stories, 34%); none split.

**When the feed has no text.** Some digests' feeds carry only a title and a link. For a new
article with no text at all, the reader reads its page (at most 3 a read, inside the feed's own
fetch slot) and splits that. Feeds with an excerpt aren't followed to their pages: in the
measurement an excerpt led to a page drawn by script, which can't be split. An issue that
isn't a digest, or whose page can't be read, stays one entry.

**Not yet:** an entry's row doesn't say it came from a digest (it would need a field on the
synced capture), and the dashboard doesn't count digests apart.

## Validation events

For the PostHog validation dashboard (CLAUDE.md, habit 6). Each carries `plan`, and none carries a
feed URL or a title.

- `feeds.check.finished`, once per device check: how many feeds it checked, what arrived, what
  the cap of 20 dropped, how many our stored copy answered, how many are gone, and how many
  couldn't be read.
- `feeds.entry.made`: the feed's kind, whether the reader chose it or a pace made it, the hours it
  waited, the key it was made on (`own` costs us nothing), and the `overviewId`.
- `feeds.entry.failed`: the kind and the queue's problem (for example `needsTranscribing`).
- `feeds.entry.removed`: the kind, when the reader takes a waiting entry out unmade. Unfollowing
  counts what went in `feeds.settings.unfollowed` instead.

The quality signal is how many entries become overviews, by kind: `entry.made` against `arrived`.

## Following from a link

Design: "OV-219 1 Following From a Link" (219a–219d), hand-off
`design_handoff_ov219_following_feeds/`.

**What Create follows** (`followLinkOf`): only a link that is clearly something to follow, and
only signed in (`useFeedApi`):

- a YouTube channel link: `/@handle`, `/channel/UC…`, `/c/…` or `/user/…` (with `/videos` and
  the like), or a channel's own feed;
- an Apple or Spotify show link with no episode in it;
- a feed address: a host starting `feed.`, `feeds.` or `rss.`, or a path ending `/feed`, `/rss`,
  `/atom` or in `.rss`, `.atom` or `.xml`.

Anything else, a home page included, is made as an overview as today, and YouTube playlists are
unchanged. Pasting one, pressing Generate on one, or a link handed over from the home page opens
the follow preview in Create's place (`FeedFollowFlow`), which looks the link up
(`POST /api/feeds/lookup`).

**The preview** (219a): the kind in words with its icon, the artwork (round for a channel), the
title, the site as a link; a card with what's counted in code (`feedPreview`): how many entries
the feed holds ("latest" for a channel, or a full stored copy of 50), and how many are already in
the library or queue, then the pace and order lines with Change; the latest three, each with its
kind, date and length (`feedEntryLine`); and the summary line (`paceSummary`), which follows the
pace and order in a polite live region. **Add the latest N to my queue** queues the newest ten not
already held; **Only new ones from now on** queues nothing. There is no Cancel: ×, Escape, the
backdrop and dragging the sheet close it. On a phone the summary and actions are fixed at the
sheet's foot.

**Pace and order** (219b) is a step of its own, both as radio groups, each pace saying what it
makes in the source's own noun (`paceMenuLine`): *Only when I choose* (the default for feeds), *Up
to 1 a day*, *Up to 5 a day*, *As they come*; *Newest first* (the default) or *Oldest first*.

**Following** (`useFollowFeedMutation`) writes the `followedFeed` record, marks every entry this
device has seen, and queues the backfill asked for as entries from the feed.

**The states** (219c), each under the pasted link with the heading focused:

| The lookup | Says | Offers |
|---|---|---|
| already followed | "You already follow …" with its pace, order and how many wait | the backfill, Done |
| nothing new | "Nothing new to add: the latest are already in your library." | Only new ones |
| 50 followed | "You follow 50 feeds, the most there can be." | Cancel (Open Settings comes with Settings › Following) |
| `unreachable`, or the request failed | "We couldn't reach … just now." | Try again, Cancel |
| `gone`, `closed`, `missing` | "This feed has gone." (warning) | Cancel |
| `busy`, or our rate limit | "We're reading a lot of feeds right now." | OK |
| `noFeedOnPage` | "This site doesn't name a feed, so there's nothing to follow." | Make an overview of it, Cancel |
| `notAFeed` | "That link isn't something we can follow." | Make an overview of it, Cancel |
| `noPublicFeed` | "This show has no public feed, so there's nothing to follow." | Cancel |

**Events** (`feeds.preview.*`, each with `plan` and where it was opened from): `followed` with the
kind, the backfill, how many were queued, the pace and whether it was the default, and the
order; `closed`; and `refused` with why.

**The quiet offers** (219d). On a Just now row, *Follow the show* sits under an episode being made
or made, and *Follow this site* under an article whose page names a feed: our server's article
read returns the first feed link in the page's head as `ExtractedArticle.feedUrl`, and an
episode carries its feed already. Only signed in, and not for a page the extension read. It's an
underlined link-like button with the kind's icon that never takes focus by itself (`FollowOffer`),
and it opens the same preview inside Create with a back button, "Back to Just now", that returns
there; once followed, the row says "✓ Following **The History Show** · Podcast · Only when I
choose".

## Finding a site's feed

`feedLinksInPage` reads a page's head for `<link rel="alternate">` of type
`application/rss+xml` or `application/atom+xml`, against the page's address (or its
`<base>`), each once, and stops at `<body>`. It is what *Follow this site* under an article
uses, and what a YouTube channel's page offers for its own feed.

## What real feeds showed, 27 Nov 2026

22 public feeds, read from the owner's Mac: 7 Substack, Ghost, WordPress and Medium
newsletters and blogs, 9 other blogs and news sites, 4 podcasts and a YouTube channel.

- 6 of 22 are Atom, every YouTube channel feed among them.
- 15 send an `ETag` and 9 `Last-Modified`, and 4 send neither (YouTube sends
  `Cache-Control: max-age=900` instead). The 30-minute stored copy does the work and a
  conditional request is a bonus.
- Blogs are 25–830KB. Podcasts are 2–6MB with 355–1,022 items. A YouTube channel feed is about
  50KB with its latest 15 videos.
- Many blogs carry the whole post (`content:encoded`, Atom `<content>`).
- 5 of 6 home pages named their feed.
- One podcast carried Podcasting 2.0 transcript tags (777 of 1,022 items).
- YouTube channel feeds load from our server in London with no proxy (three fetches from
  production, 13–388ms), so a followed channel spends neither proxy money nor Data API quota.

`readFeedItems` read all 22: every format, every entry's kind, and the podcasts stopped at
50 entries, each in under 20ms.

## Legal

Agreed with the owner on 27 Nov 2026, for the slice that first saves followed feeds to an
account: the privacy page names the feeds a reader follows beside playlists; the stored copy
of a feed is never linked to an account and goes after 90 days unchecked; publishers see our
server, never the reader; feed addresses are never logged. The terms name the 50-feed limit.
Reading a feed and finding a site's feed store nothing about a reader.
