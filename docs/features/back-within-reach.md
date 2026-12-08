# Back within reach on a phone

What OV-167 built from designs 167a–167f and the motion prototype (`OV-167 1 Back Within
Reach.dc.html`, `OV-167 2 Listening Strip and Compared.dc.html`, `OV-167 3 Motion
Prototype.dc.html` in the Claude Design project), and where the build departs from them.

## The problem

On a phone the note's head scrolls away, and its `← All overviews` with it, so leaving a
long note meant scrolling back to the top. The tab strip and the player bar already stick,
and on a 390 × 844 phone they and the app's bar leave about 530px for the note while
listening, so nothing could be added to that stack permanently.

## What was built

**The bar's brand slot takes over the way back (167a–167c).** Once the head's own link
has scrolled under the sticky band, the slot that held the mark and the wordmark holds
`← All overviews` instead; scrolling back up past the same edge hands it back. The whole
slot swaps, mark included: keeping the mark beside the arrow would put two links in one
box, one going home and one going back, with no telling them apart by touch. Nothing
else in the bar moves, because the box is the same in both states. `+ New` stays as it
is. On a tablet, between 48rem and 62rem, the same happens and the `Overviews` nav
beside the slot is left alone. Wider than that the head keeps its own arrangement and
the bar keeps the brand.

**The panel hands over too, at any width** (OV-205, 205h and 205w). It was excluded while
its reader had no back link to lend; 205b gives it the phone's, so the only thing left
excluding it was the width query. `handoffLive` now reads
`headBackLink !== null && (isPanel || headScrollsAway)`, and the hand-off's stylesheet moved
out of `@media (max-width: 61.9375rem)` to be keyed off `.brandSlotLive` — the same
condition, stated once, by the component that already decides it. That is also what keeps a
panel dragged wider than 400px behaving as a panel.

**One link, one name.** Both the head's link and the bar's are `All overviews` with the
same arrow, both go to the library, and only the one showing is reachable: the other is
`inert` and `aria-hidden`. If the link that has focus is the one that leaves, focus moves
to the one that arrives, which has the same box. `backWithinReach.iwft.ts` counts the
reachable links named `All overviews` to say whose turn it is.

**The hand-off** runs in two overlapping beats on `--motion-arrive`: the mark turns a
third of a turn and shrinks away while the wordmark lifts and softens; from about a third
of the way through, the arrow draws itself and slides in with a small overshoot, and the
label settles a beat behind it. Scrolling back reverses the order, so the mark springs
back last. The timings are the prototype's fractions of one duration, in
`AppShell.module.scss`. Reduced motion gets an instant swap through `theme/global.scss`'s
rule.

**What triggers it** is one `IntersectionObserver` on the head's link with the sticky
band's height as a negative top margin (`useBackInBar`), so the change fires once per
crossing of the band's lower edge. The band is the whole masthead, status strip
included, which is why a strip under the bar moves the edge rather than hiding the link
behind it (167e). The read-along's follow scroll is instant (`following-playback.md`), so
it crosses the edge once rather than hovering on it; the IWFT watches the attribute for
a second while the note is paced to say so.

The reader lends its link to the shell through `BackLinkHandoffContext`: the masthead
registers the element and what following it does, from a mount effect rather than a
callback ref, because the router's `Link` merges refs into a new function on every render
and a callback ref would be detached and re-attached, and the shell's state set, on each
one.

## Every page with a way back

OV-193 generalised the slot. A page lends its back link with `useLentBackLink`, giving
the destination and the label along with the element, and the bar's link takes both.

OV-205 added the case of a page with no head to scroll away: `HeadBackLink.element` is
nullable, `useLentBackLink` takes `inPage`, and `useBackInBar` reads a null element as "the
slot holds it from the first frame" rather than watching for a crossing that can never
happen. That is settings and its sections in the panel (205d-2). The
overview lends `← All overviews`; the settings page lends `← All overviews` (`← Back` in
the panel, where the slot never swaps anyway); a section page lends `← Settings`. The
settings links used to stick under the masthead (43h) and now scroll away like the
overview's, which is what lets the slot take over (`settings.md`, "Ways back").

OV-168's pages shipped without lending theirs and were brought into line after: a
project's page lends `← All projects`, and All projects lends `← All overviews`. **Any new page with a back link lends it the same
way** (`frontend-architecture-guide.md` §1.3).

## Back in history, or home

The design's definition of done is that the library comes back where the reader left it.
A push to `/` never does that: the router's `ScrollRestoration` scrolls a new location to
the top and restores a position only on a pop. So both links go **back in history when
the destination is the entry behind this one**, which is also what makes a tap and the
edge-swipe gesture land in the same place; otherwise, after stepping to a neighbouring
note, or on a cold load or a shared link, the link is a plain link home. The router only
says where you are and how you got there, so `useHistoryTrail` keeps the session's
entries by location key (`historyTrail.ts`, unit-tested) and `useBackToLibrary` reads the
entry behind (`useBackTo`, which the settings links use too). A modified click (a new tab)
is always the plain link.

## Back to where you were

The links used to name a fixed parent: an overview always said `All overviews`, a project
always `All projects`, settings always `All overviews`. Opening a note from a project and
tapping back then dropped the reader in the library, not the project they came from. Now
every way back names **the page behind this one** and goes back in history to it
(`useWayBack`), so the page comes back where the reader left it, scroll included.

- **What the page behind is called** comes from `placeOf`: the library is `All overviews`
  (the panel's home name in the panel), All projects is `All projects`, a project is its
  own name, and Ask, the queue, Settings and a settings section are `Ask`, `Queue` and
  `Settings`.
- **An overview is the way back only from settings** (`toOverview`), where the reader
  stepped out of a note to change something and wants that note back; it is named by the
  note's title, cut to one line with an ellipsis (`Overview` if the title is unknown). Behind a project page an overview gives way to the fixed parent,
  `All projects`, since a project sits above its overviews.
- **Some entries are passed over.** An overview passes over other overviews, so stepping
  to neighbours and back still returns to the project or library the first one was
  opened from, however many steps that is. Settings passes over its own sections, and a
  section passes over the others, so moving between sections never becomes the way back.
  Any entry for the page already showing is passed over too.
- **Anything else falls back to the fixed parent as a plain link**: a cold load, a shared
  link, or arriving from a page that is never a place to go back to (sign-in,
  onboarding, the policy pages).
- A long name, such as a project's, is cut with an ellipsis in the bar's slot, which stays
  the wordmark's width. Settings' own link cuts a note's title the same way.

`useBackTo` still serves the sign-in flow, whose way back is only ever home.

## Analytics

`reader.page.backFollowed` gained `from: head | bar`, so the bar's link is counted on its
own.

## Departures from the design

- **The box is the brand's own, not a fixed 176 × 56px.** The brand stays in flow,
  unseen, and the back link lies over it, so the box is the same in both states as the
  design asks, but it is as wide as the wordmark needs: at 176px the 20px wordmark wrapped
  at 390px, and a fixed box would have overflowed a 360px phone.
- **`--motion-arrive` (300ms), not `--motion-state` (120ms), is the base duration.** The
  design names `--motion-state` for "about 320ms"; the token is 120ms, which would make
  the two beats unreadable, and the app's own rule puts arrivals at 240–300ms.
