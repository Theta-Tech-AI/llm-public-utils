# Findings ledger

**Why a ledger:** the checklist says what good looks like; this file says what real campaigns actually found, so the next campaign looks there first. Every campaign adds a dated section, newest first, with one line per finding: *class — symptom — cause — fix — caught by (probe field / screenshot / neither)*. When a class shows up in two campaigns or on two pages, promote it (a checklist rule, a fix pattern, a probe change) and mark the line `→ promoted to <file>`.

Keep entries provider-neutral: the framework and the fault, not the product or its domain.

## 2026-12 · A business app with about eighty routes: every page from its route table, then a deployed site with real data

- **Many pages, one fault: the frame** — bars took 14 to 36 % of the height on most pages: two fixed rows at the top, two at the foot, and hundreds of lines of page rules that restyled a shared header — one header owner for the phone, one bar per side, the page scrolls with its header — probe `barsOverShare`, which counts the shell's own rows outside the scroller
- **A list of pages kept by hand misses pages** — the record pages were never probed — read the pages from the app's route table and stop on a route parameter with no sample → promoted to [loop.md § 3](loop.md#3--probe)
- **A fault named by its CSS class has no owner** — nobody knew which component to change — `window.__mobileProbeOwner` adds the component to each name; then one table by owner
- **A probe with false alarms is not a gate** — a button on a card whose link fills the card, text that passes under a bar, a citation number, a decoration cut on purpose, two full-size rows that touch — correct the probe first, then count
- **Real data finds what fixtures hide** — a clean local sweep, then five faults on the deployed site: table rows whose names had shrunk to nothing beside their tags, a page number cut to one letter, paragraphs set to the right by a shared card layout — sweep once more with real records after the deploy — caught by screenshots
- **The box moves while a person types** — a counter and a notice above the field left and came back with each autosave, over 100 px each time — keep their room while they are hidden and let the browser anchor the scroll — caught by logging the focused field's top during a save
- **Arrival opens a help bubble** — the page focused the first button of the step, which was the help mark — focus the answer's own control; on a touch screen focus the step, because a text box opens the keyboard — caught by screenshot
- **A pinned row hides with the keyboard, and with it "not saved"** — the row freed its height for typing — keep it only while a change is not saved, with the words alone on it → promoted to [checklist M6](checklist.md)
- **A phone held sideways is still a phone** — a panel chose sheet or popover by width alone and opened as a small popover at 844 x 390 — ask the shell's one rule (narrow, or short with a touch pointer), and give the short sheet up to 90 % of the height
- **Controls drawn over a map** — zoom buttons stood over the lowest card, because a phone's canvas has no empty corner — a row under the canvas
- **A row that measures itself while it is squeezed** — a label change left four buttons where two fit — measure the neighbours at their own width too, with the shrinking switched off
- **A shared scroller outlives its page** — once the shell scrolls, the next page opens half-way down — set it to the top when the address changes, before the new page restores its own place

## 2026-11 · Short screens with enlarged text (320 x 500 and 568 x 260 at 200 %)

- **The first screen goes to repeated chrome** — a parent link that wraps, a title over three lines, totals and filters in boxes of their own — one compact row for the parent, the title and the main action; the rest in one named menu
- **The action that repairs an error starts below the fold** — a long message stood above Retry — a short message with its action in the page's action place; the details behind a disclosure
- **An opened detail starts outside its panel** — a tool's input, a source's error, a restored row — scroll its first line into the panel's own scroller, and leave part of the control that opened it in view
- **Enlarged text doubles rem-based buttons** — an 88 px button took a second row — keep the hit area at 44 px and let only the words grow
- **A word splits beside a decoration** — a chevron, a switch track or a pill's padding left too little width for one word — a fixed slot for the decoration, the rest for the label; measure the line boxes of each word
- **Focus falls to the page** — a button that disappears after its action (Load more, Add row, Cancel) — move the focus to what the action brought
- **A sheet repeats the page** — a guide and a card inside the sheet brought a second set of headings and controls — one surface, one job → promoted to [checklist M13](checklist.md)

## 2026-11 · Round 2: the app of the first campaign again, with the v3 skill, 8 lanes

- **Base rules paid off** — the lanes deleted 11 per-instance rules (size bumps, field sizes, per-host insets, overflow hides) that the base rules now cover; lint findings fell 45 → 27 → promoted to [fan-out.md § integrate](fan-out.md#4--integrate-then-check-parity), [fixes.md](fixes.md#-text-and-inputs)
- **Probe false positives** (6 of 8 lanes) — `crowded` read an 8.0 px gap as 7; a `tabindex` tooltip trigger counted as a target; a 13 px pill counted as body text; `escapes` flagged hidden, scrolled, decorative and 2 px glyph-overhang cases; a sticky toolbar over scrolled text and an icon inside its own input counted as overlaps; a control cut by the scroller edge read as a small target; decoration and pan regions counted as `clipped` → probe v4
- **Probe misses, each found only by screenshot** — a value broken one letter per line, a table word split in two, an icon-only button with no name, a heading shown twice on the first screen, a list squeezed under a hero → probe v4 (`letterColumn`, `splitWords`, `unnamedControls`, `repeatedHeading`, `squeezedScroller`)
- **Frame crowding hidden by the page root** — a root of `main` hid the header's own controls → run once with the root `body` → promoted to [loop.md § 3](loop.md#3--probe)
- **Second-model catch** — a phone variant dropped a status the desktop shows; neither probe nor screenshots saw it → promoted to [checklist M6](checklist.md), critique question 14
- **Coordinator traps** — a filter panel the agent opened looked like a lost collapse; an overflow one agent reported did not reproduce on the integrated build; a refused edit to a shared file → promoted to [fan-out.md](fan-out.md#2--the-brief)
- **Harness traps** — no touch emulation, viewport and color scheme reset on navigation, double-encoded probe JSON, shared scratch folders, silent scripted replaces, relative screenshot paths, a dark default scheme, skipped research when search is a deferred tool → promoted to [harness.md](harness.md#driver-traps-agent-browser-027), [research.md](research.md)
- **Fault classes** — one type scale, a field minimum that an unlayered rule beat, `overflow-wrap: anywhere` in tables, a second inset from a shared component, a base rule with a higher threshold than the phone line, a standalone 44 px action, ragged wrapped alignment, a no-wrap label column, a hero squeezing a list, a padded hit area on a 44 px control → promoted to [fixes.md](fixes.md)

## 2026-11 · React + Vite + Tailwind SPA, 20 routes, dark-first design system, 19 page agents

### Campaign shape

- **The frame dominated** — every page agent reported the same four faults: page header in two or three rows with the title running under a "Next" button at 320 px, a 24 px side margin (an 8 px panel padding on top of a 16 px page padding), a "‹ Parent" back link 14 px high, `100vh` on a shell element — they belong to the shared frame — run the shell agent first → promoted to [SKILL.md](../SKILL.md#-the-campaign), [fan-out.md § ownership](fan-out.md#1--ownership)
- **Nothing to fix** — three of the first six reports were "no change": routes that only redirect or render a title plus a shared empty-state panel — classify routes before assigning → promoted to [fan-out.md § inventory](fan-out.md#0--inventory-every-page-the-app-serves)
- **Stale inventory** — a page file named in the brief did not exist, five served routes were missing (one from an upstream package, one from the menu only), and one page file had no route at all (dead code) — the inventory was read from an old checkout and from one route file — inventory from the branch tree, reconcile router and menu → promoted to [fan-out.md](fan-out.md#0--inventory-every-page-the-app-serves)
- **Empty records hide row faults** — a page's document rows were never rendered because the chosen project had none — pick a record with data per page → promoted to [loop.md § 0](loop.md#0--set-up-once)
- **Locked records hide forms** — a locked project showed no editable step, so input sizes and the keyboard rule went unchecked — name an unlocked record for form pages
- **Read-only rules hide editors** — the section editor's toolbar was never opened because the shared data must not change — give the agent a throwaway record it may edit, or check editors against a disposable environment
- **Research skipped under pressure** — one agent of the twelve that got the research instruction skipped it — make research a numbered loop step, not an add-on → promoted to [loop.md § 1](loop.md#1--research-before-your-first-fix)

### Harness and method

- **Loading skeletons** — the first screenshot showed grey bars — taken before the list query answered — wait for a loaded element's CSS selector → promoted to [loop.md § 0](loop.md#0--set-up-once)
- **Device emulation without touch** — `set device` left `(any-pointer: coarse)` false — the driver sets user agent and pixel ratio only — test phone rules by width → promoted to [harness.md](harness.md#driver-traps-agent-browser-027)
- **Token mint over a local certificate** — `curl` to the local HTTPS backend failed while the browser trusted it — system and browser trust stores differ — mint through the preview's proxy → promoted to [harness.md](harness.md#shape)
- **Leaked preview servers** — `stop` reported success but the server kept its port — the pid file held `$!` of a backgrounded list — start the server as a simple command → promoted to [harness.md](harness.md#shape)
- **Cold start under load** — 16 dev servers compiling at once took a 32-core machine to load 34; first loads took over a minute and tool calls timed out — warm the base's dependency prebundle before cloning; run start, login and viewport as separate calls → promoted to [harness.md](harness.md#shape)
- **"Could not start" on first paint** — a failed dynamic import right after a cold start or an edit — the dev server was still compiling — reload once → promoted to [loop.md § 0](loop.md#0--set-up-once)
- **Viewport reset** — the first probe measured 1280 px — opening the page reset the viewport — set the viewport after login; read `viewport.w` → promoted to [harness.md](harness.md#driver-traps-agent-browser-027)
- **Older shared backend** — a page crashed on a missing API field — the local backend was built from an older branch than the worktree — rebuild the backend from the same branch; never patch the page around it → promoted to [harness.md](harness.md#shape)
- **Inner scroll container** — full-page screenshots showed only the first screen — the app scrolls in its own container — scroll the container and shoot in steps → promoted to [loop.md § 2](loop.md#2--shoot)
- **Blocked tools in sandboxed agents** — `sleep` and `npx -y <pkg>@latest` were denied — use the driver's `wait` and the web versions of the guides → promoted to [harness.md](harness.md#driver-traps-agent-browser-027)
- **Text selectors** — `wait "text=…"` and `click "text=…"` missed elements on screen — use CSS selectors or snapshot refs → promoted to [harness.md](harness.md#driver-traps-agent-browser-027)
- **Two agents on one preview tree** — a helper agent started and stopped a preview from the coordinator's worktree; the shared pid file then pointed at the wrong server and a start reported "port in use" — one preview per worktree, one owner
- **Dev auth host name** — local e-signing fell through to the real identity provider in the preview — the app enables its fake signing only for `localhost`, and the preview ran on `127.0.0.1` — serve and open the preview on `localhost` → promoted to [harness.md](harness.md#shape)
- **Half-built base published** — a failed dependency install still left a base directory that later starts reused — `set -e` does not apply inside `$(...)` without `inherit_errexit` — enable it, publish by rename only after success → promoted to [harness.md](harness.md#shape)
- **Hot reload crash** — a CSS update in the middle of a context-heavy panel threw a provider error — hot reload remounted part of the tree — reload; not a real fault

### Probe

- **Overflow in the app's scroll container** — a visible horizontal scrollbar while `pageScrollsSideways` was 0 — the probe treated the page's own scroll container as an intentional region — measure page scrollers (about viewport-wide, vertical) as the page — screenshot → probe changed
- **Overlap** — a header title ran under a button at 320 px; nothing flagged it — the probe had no overlap check — `overlaps` → probe changed
- **Body text at 14 px passed** — only text under 12 px was flagged — add `smallBody` and a `textSizes` histogram → probe changed
- **Shell noise** — `smallTargets`, `truncated` and `vhRules` reported the same frame items on every page — add a page root (`window.__mobileProbeRoot`) → probe changed
- **Crashes** — a numeric `value` and a selector list split at a comma inside `:is()` aborted the whole probe — guard both → probe changed
- **Transient crowding** — a crowded pair while the page loaded, or after `scrollIntoView` put content under a sticky header — probe at scroll top after the content selector is present → promoted to [loop.md § 3](loop.md#3--probe)
- **First-screen blindness** — tall stat tiles and a rail of cards pushed the main chart two screens down with every count at 0 — the probe has no notion of "first real content" — screenshot only; critique question 1
- **Popovers** — a status popover clipped at the right edge was invisible to the probe while closed — shoot every popover open → critique question 12

- **Touch-only target rules** — 175 small targets on a page that already had 44 px rules — the rules sat under `@media (pointer: coarse)`, which a headless phone viewport never matches — apply phone target sizes by width too: `@media (any-pointer: coarse), (max-width: <bp - 1>px)`; on real phones the original rule did apply, so read such counts with `viewport.coarse` in mind — probe `targets` + `viewport.coarse` → promoted to [fixes.md](fixes.md#-small-or-crowded-targets)
- **Modal false positives** — crowded pairs reported for page elements behind an open modal — the probe measured the inert page too — check the dialog screenshot; set the page root to the dialog while it is open
- **One wrapper, many targets** — 45 small targets on one step came from one focusable tooltip wrapper around a status pill — group the list by component before counting causes
- **12 px meta text** — after the pass, the home cards still carried 77 lines at 12 px (allowed as the floor, under the 13 px secondary size) — `smallSecondary` reports them; a project decides whether its meta lines move to 13 px
- **Capped lists** — `targets` listed 15 of 175 — the probe caps each list — group the full list by tag and size when a count is large

- **Probe review rounds** — three second-model rounds on the probe found 19, then 14, then fewer edge cases (page-scroller guesses, invisible or clipped boxes, native modals, label-wrapped inputs, viewport-unit overrides) — a geometric heuristic never ends in a perfect rule — add explicit hooks (`__mobileProbeRoot`, `__mobileProbePageScroller`, `[data-scroll-region]`), state each limit in the header, and cap the review rounds
- **Desktop leaks** — three page fixes changed the desktop look (unprefixed `!shrink`, `min-h-11`, state-coloured borders) — fixes written without a phone prefix — review every class a phone fix adds for a breakpoint prefix; compare the 1280 px screenshot — second-model review

- **Localhost could not show five states** (editor in edit mode, document rows, a long lineage graph, an editable intake, a simulation report) — the local stack had no record with that data — borrow one record from the development environment through the app's APIs (capture → import), sign in as its roster editor by id; four states became checkable locally, the simulation report stays a named gap (append-only run tables) → promoted to [harness.md § borrow](harness.md#borrow-data-never-move-the-loop)
- **Frame redesign in parallel** — a header overflow built on the old header conflicted with another session's frame move — the frame had two owners for an hour — ask the frame owner first and hand the rule over → promoted to [fan-out.md § ownership](fan-out.md#1--ownership)
- **Probe false positives on rich pages** — SVG edge paths of a graph counted as overlaps (42–69 on one page); a sticky toolbar over scrolled text counted as overlaps and crowded; an `::after` hit pad made its control count as truncated and as a small target; a `role=toolbar` scroll row with a label counted as an unnamed region — read the lists, not only the counts

- **Probe v3 measures, it does not guess** — five review rounds patched box-geometry rules (pads, SVG edges, sticky bars, page scrollers) — the probe now samples real hit areas with `elementFromPoint` and checks content against its card; on a heavy page it ran in about 1 s instead of 7 s, and real pages in 80–650 ms — the operator's choice after the talk-through
- **Repeated class, one rule** — text ran past its box five times (a pill, a cost row, a crumb, a 1 px bar, a card at 1280 px) — no base rule for long tokens and min-content tracks — one app-wide containment rule and the `escapes` check → promoted to [checklist M12](checklist.md)

### Page faults (fix patterns in [fixes.md § patterns](fixes.md#-patterns-from-the-first-campaign))

- **Sentence in a pill** — page scrolled sideways — `shrink-0` + no-wrap — wrap and shrink — screenshot
- **Unscoped desktop padding** — second and third text edges (x=48 on a 390 px screen) — `p-6`, `px-7`, four nested paddings — scope to desktop, zero nested layers — probe `edges`, screenshot
- **Card around one list** — text one card inset inside the margin, 25 characters per line — card chrome only on desktop — probe `edges`
- **Breakpoint prefix** — phone rules stopped at 640 px — `sm:` instead of `md:` — use the prefix that matches the app's breakpoint — neither
- **Rail of repeated cards** — six tall cards before the main chart — grid auto-fit stacked them — snap strip — screenshot
- **Stacked table rows** — a 6-cell row became ~900 px of label blocks; sorting vanished with the header — generic stack rule — grid card per row; sort select in the filter panel — screenshot
- **Three filter fields before content** — first record below the fold — filters always open — one "Filter · n" button beside the search — screenshot
- **Header actions in three rows** — two export buttons and a "Next" stacked, ~300 px of header — no phone rule for the actions slot — one row, two visible, the rest behind "More" — screenshot
- **Small inputs** — 14 px search and textarea — a shared field class sized for desktop — `max(16px, 1rem)` on phones — probe `smallInputs`
- **`em`-sized superscripts** — citation numbers at 9.9 px — `0.62em` of body text — `max(0.62em, 0.75rem)` — probe `smallText`
- **Hidden grid item kept its track** — name pushed to x=100 — fixed `grid-template-columns` — reset the template and the child's column — screenshot
- **Segmented control scrolling sideways** — 15 unnamed scroll regions — no-wrap fixed-width options — wrap and grow — probe `unnamedScrollRegions`
- **Mid-word breaks** — "Develo/pment", "SUPE/RUSER" — four columns squeezing the name; caps letter-spacing — three columns; less letter-spacing — screenshot
- **Ellipsis on names everywhere** — many `truncate` classes on names and labels — one-line row designs — `md:truncate` with `overflow-wrap: anywhere` on phones; fix a shared chip once at its owner — probe `truncated`
- **One owner, many small labels** — 10–11 px marks on every card from one chip component — fix the size once in the owner, not at seven call sites — probe `smallText`
- **Container cannot style itself** — a wrapper's frame rule inside its own `@container` query did nothing — container queries style descendants — use a media query for the wrapper — screenshot + computed style
