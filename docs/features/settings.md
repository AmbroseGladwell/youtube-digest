# Settings is a short list of sections

Design: "OV-51 Settings Sections" (51a–51g). Card: OV-51.

Settings used to be one long column: the voice picker, the plan, the key note, the keys,
sync and the build line, one after another. More settings are coming (personalisation,
connections, shared links), so the page is now a list of sections. Each section has its own
route and its own page.

## The sections

In order, each with the value its row shows:

| Section | Route | Row value | Shown when |
|---|---|---|---|
| Account & sync | `/settings/account` | first name (or email) · the sync status line; signed out, "Not signed in" | the shell can sync |
| Plan | `/settings/plan` | the plan and the count the next overview uses ("Free · 7 of 10 left") | always |
| Usage | `/settings/usage` | that count, or "This month" (OV-351) | signed in |
| API keys | `/settings/keys` | whether the Anthropic key is set · model | always |
| Connections | `/settings/connections` | "N connected" or "None", or "Sign in first" | the shell can sync |
| Narration voice | `/settings/voice` | voice · accent | there is narration (signed in) |
| Cooking | `/settings/cooking` | "Voice on · Ready" | always (`recipe-notes.md`, "Muting the voice" and "Timers") |
| Personalisation | `/settings/personalisation` | "Every section", "3 of 4 sections", or "Summary and key points only" | always (`personalisation.md`) |
| Appearance | `/settings/appearance` | theme · accent, e.g. "System · Orange" | always (`appearance.md`) |
| Milestones | `/settings/milestones` | the time saved · how many of the ten milestones are reached, e.g. "9h 47m saved · 3 of 10" | always |
| Following | `/settings/following` (`/settings/playlists` redirects here) | "Following 3" or "None", feeds and playlists together | there is a server to read feeds and playlists through (`followed-feeds.md`, `playlists.md`) |
| Shared links | `/settings/shared` | "3 shared", or "None" | there is an account to share under (`docs/features/sharing.md`) |
| Privacy | `/settings/privacy` | "Not chosen", "On" or "Off" | there is a server to send to (`analytics-consent.md`) |
| About | `/settings/about` | the version | the shell knows its build |

A section whose panel would show nothing is left out, both its row and its route. Its
address then opens Settings as `/settings` would (`CLAUDE.md`, "degrade visibly").
`useSettingsSections` decides this, and `settingsRowValues` writes the row values from what
each panel already reads.

Plan is its own section rather than part of Account, so a Free reader with no account still
finds it. **Design 95d moved it second, under Account & sync** (OV-104). OV-51 had put it
near the bottom, "below the things people change, above About", and that reasoning stopped
holding when the row began carrying usage: how many overviews are left this month is
something a reader checks, not something they set, so it belongs with the other facts about
their account rather than beside the version number. The same turn moved Narration voice
below Connections and Milestones above YouTube playlists.

Cooking (OV-284, design 284ai) sits right after Narration voice, holding Read steps aloud (OV-289) and the timer sound. Personalisation (OV-46) follows it, and is described in `personalisation.md`. Appearance follows it (`appearance.md`). Privacy sits between
Shared links and About (`analytics-consent.md`). About stays last, with the privacy policy
and terms linked under the version. Connections is described in `mcp-connector.md`, YouTube
playlists in `playlists.md`, Milestones in `time-saved.md`, Shared links in `sharing.md`.

## Two panes, or a list then a page

- **Wide (51a, 51c):** the list is on the left and the chosen section is on the right, capped
  at 600px. The current row takes the stone tint with a stone ring, plus
  `aria-current="page"`. `/settings` shows the first section. Tabs were considered and
  rejected: they lose each row's value and wrap at eight sections.
- **Phone and the side panel (51d–51g):** the list is the page. Each row opens its section
  on a page of its own, with "Settings" at the top as the way back (43h's header, reused for
  every section). It scrolls away with the section, and the app bar's slot takes it over
  (`back-within-reach.md`). Below 768px the layout switches, using `PHONE_QUERY`, the same
  breakpoint the rest of the app uses. The panel always uses this layout.

Every section heads itself with an `h2`, and arriving on a section by its route moves focus
to that heading. The list is a `nav` named "Settings sections".

## Deep links

- The player bar's voice link goes to `/settings/voice`. The picker scrolls the reader's
  voice into view, as it did before (43i).
- Every "set up your keys" link goes to `/settings/keys`: the home page, the new-overview
  form, the panel's capture screen, and the injected button when keys are missing.
- The account menu's Settings item goes to `/settings`.

## Account & sync

Signed in, the section is 51a's two tiles: **Signed in as** (since OV-14 two rows, Name and
Email, each with its own Change; `account-changes.md`) and **Sync** (the status line, with a
tick when nothing is waiting, then Sync now and, on the web, Connect the extension). Sign out
sits below the tiles as a quiet button, and since OV-184 Delete account… under it in the same
style (`account-deletion.md`). A session the server has forgotten swaps Sync now for
Sign in again. While an account row is open, Sync now steps down to a secondary pill so the
row's own button is the only orange on the screen (design 14a). Signed out, there is one Sync
tile that points at the sign-in and create-account pages.

## Ways back

The main Settings page, which is the list (and on a wide screen the list with a section
beside it), leads back to the library: "All overviews", or "Back" in the panel. A section on
its own page, on a phone or in the panel, leads back to the list: "Settings".

Neither link sticks. 43h kept "Settings" under the masthead while the section scrolled;
since OV-193 both links scroll away and the app bar's brand slot becomes the way back once
they have passed under it, exactly as on an overview, and both go back in history when the
page behind is the one they lead to (`back-within-reach.md`). The bar's link is counted
under the same events with `from: bar`.

Going from the list into a section uses the forward transition, and going back to the list
uses the back one. Switching between two sections, which on a wide screen swaps only the
pane, uses neither.

## Where the build departs from the design

- **"All overviews" stays on the main page.** The design draws no way back to the library,
  but Settings had one before and keeps it.
- **The extension's separate-library note** became the Account section's signed-out hint,
  and went with OV-46: signed out there is no library to keep. The hint now says signing in
  keeps the extension's library in step with the web app.
- **About shows the build line and the privacy policy and terms links.** It is its own
  section so that it has room to grow.
- **No screenshot tests.** The card asks for screenshots at 1200, 390 and 400×600, but this
  repo has no screenshot harness yet. The layouts are covered by
  `settingsSections.iwft.ts` at desktop and phone widths, and by the panel scenarios.
