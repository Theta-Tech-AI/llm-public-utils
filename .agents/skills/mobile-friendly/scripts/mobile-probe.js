// mobile-probe.js: measure the phone-layout faults a screenshot hides, on the page as it is rendered now.
// Run it in the page, for example:
//   agent-browser --session <s> eval "$(cat .agents/skills/mobile-friendly/scripts/mobile-probe.js)"
// The default root is the whole body, so the frame's own controls (the header) are judged. To judge one page and not the
// shared frame, set a root first (it limits targets, text, edges, overlaps, escapes, clipped and the checks below;
// page sideways scroll, overflow, scrollRegions, bars, offscreenFixed and vhRules stay global; set it to '' to clear it). Run both: a page root such as
// `main` hides the header's own crowding.
//   agent-browser --session <s> eval "window.__mobileProbeRoot='main'; $(cat .agents/skills/mobile-friendly/scripts/mobile-probe.js)"
// It returns JSON with these keys. Each list holds the worst offenders (at most LIMIT); `counts` holds the full totals.
//   viewport        {w, h, dpr, coarse}
//   root            {selector, found, modal}: the scope in use
//   counts          one number per fault below, 0 is clean (distinctEdges and barsOverShare are a count and a share)
//   overflow        outermost elements wider than a page scroller (the document or an app-shell scroll container)
//   clipped         elements cut by an overflow hidden/clip ancestor (content the user cannot reach; judge each one)
//                   Not judged: aria-hidden decoration, and what a pan viewport moves out of view ([data-pan-viewport]
//                   or a known map/graph library)
//   scrollers       every scroll container found; page:true marks the ones that carry the page. Scroll the inner
//                   page scroller to shoot below the fold: a full-page screenshot only shows its first screen
//   scrollRegions   narrower regions that scroll sideways on purpose (they need a name and keyboard focus)
//   targets         controls whose real hit area (see Method) is under MIN_TARGET px; hitW/hitH is the measured size.
//                   A control is a real action: button, a[href], input, select, textarea, summary or a role (button, link,
//                   tab, checkbox, radio, switch, menuitem, option, combobox, slider, spinbutton, textbox, searchbox, treeitem) or a
//                   contenteditable. A tabindex alone (a tooltip trigger) is not one.
//   sampling        {controls, sampled, covered, unsampled, points, incomplete, unsampledList}: which controls could be asked;
//                   unsampledList is {above, below, side, budget, partial}; partial carries a reason (clipped-by-<ancestor>,
//                   cut-by-viewport, under-bar, pan-region): not whole at this stop, walk the page in overlapping stops (loop.md);
//                   incomplete names the checks that the deadline cut: their count of 0 proves nothing
//   crowded         controls whose hit areas come closer than MIN_GAP px (overlap counts as 0), or where a tap in the
//                   MIN_TARGET square around one control's centre reaches the other. Not judged: a control that names its field
//                   (aria-controls) or shares its label; two targets of MIN_TARGET or more both ways may touch (rows of a list,
//                   items of a bar), but no hit area may take taps from the other's box; what passes under a bar between the
//                   ends of the scroll
//   overlaps        text over the painted box of a control it is not inside, or two controls whose painted boxes cross (what passes
//                   under a bar and a control in its field are not judged)
//   escapes         text or a box that runs past the card or panel around it (a border, background or shadow) by over 2 px, any
//                   side. A scroller (its own overflow) is the boundary: content in it is judged against a card inside it.
//                   Not judged: visually hidden or aria-hidden elements; the box of an element against itself
//   smallText       text under MIN_TEXT px
//   smallBody       running text under MIN_BODY px: text in a p/li/dd/td/blockquote/figcaption whose whole text is over
//                   40 characters, or any other element whose own text is over 40 characters. Not body: a label of 3 words or fewer, a pill or badge
//                   (rounded to half its height, with a background or border) from 13 px up, a side note (small, role=note), or
//                   the text of a pan viewport
//   smallSecondary  short text (labels, captions) from MIN_TEXT up to MIN_SECONDARY px
//   textSizes       histogram {px: number of text elements}
//   smallInputs     form fields under MIN_INPUT px (iOS Safari zooms on focus)
//   letterColumn    text over 5 rendered lines (rects on one line are merged) whose lines are all under 2 characters wide
//   splitWords      table cells that break a word across lines ("Standar/d"); a token over 24 characters is skipped, a break
//                   after a hyphen, soft hyphen or slash is legal
//   unnamedControls controls with no accessible name (aria-label, labelledby, native label, value, alt, visible content
//                   without aria-hidden parts, title); an icon-only button whose label is hidden on phones
//   repeatedHeading the same heading text twice on the first screen (page title and card heading)
//   squeezedScroller a vertical scroller in the root under 40 % of the screen height with much more content, while the page
//                   scrolls nowhere else (document and page scrollers still, or the scroller itself)
//                   The five checks above share the time budget; one cut short is named in sampling.incomplete
//   edges           histogram of where text lines start (many distinct x means nested padding ate the width)
//   bars            fixed/sticky bars and the shell's rows outside the page scroller: share = the part of the viewport height
//                   that the fuller side (top or bottom) gives to them, list = each bar
//   truncated       text cut by an ellipsis, a line clamp, or an overflow-hidden box of its own (even with no ellipsis)
//   offscreenFixed  fixed or stuck elements that cross the viewport edge (they never widen the page, so overflow misses them)
//   vhRules         CSS rules that use 100vh or 100lvh without a dvh or svh twin, on elements that exist now
//   meta            {viewport, zoomBlocked, fitCover}
//   scroller        the page scroller whose metrics follow: the innermost page scroller that really scrolls, or "document"
//   coverage        {controls, seen, unseen, unseenList} over ALL controls in scope, across the runs of one walk: each run adds the
//                   controls it sampled to window.__mobileProbeSeen. It starts again by itself at another size, text size,
//                   root or address; set it to null after a change of theme or state. Scroll, run, repeat until scrollTop +
//                   clientHeight >= scrollHeight; each one still unseen then says why
//   scrollTop, scrollHeight, clientHeight   of that scroller: accumulate coverage across scroll stops until the bottom
//   ms              run time of the probe in milliseconds
// Method: tap size, crowding and overlaps are MEASURED, not read from boxes. For each control that touches the viewport
// the probe calls document.elementFromPoint on a grid (GRID px, out to REACH px beyond each edge) and keeps the points
// where the top element is the control or one of its descendants; the hit area is their bounding box, with each edge
// refined to the pixel. So a hit pad (::after) counts, a pad clipped by overflow does not, and a control that a sticky
// bar or a modal covers (under half of its box reachable) is skipped and counted in sampling.covered. A text line
// overlaps a control only when a tap inside the line's visible rect, over the control's painted box, reaches the
// control. Containment compares Range rects (text) and boxes with the nearest container ancestor (border, background
// or shadow); an ancestor with its own overflow, an out-of-flow element, or a region that scrolls sideways on purpose
// is not judged (clipped and scrollRegions own those). Works at any width, desktop included.
// Limits: only the viewport can be asked, so controls below the fold are listed in sampling.unsampledList and not
// counted: scroll window.__mobileProbeScroller (the page scroller) and run again. What passes under a bar's
// control is not judged there. A region that only scrolls is not a tap target.
// Hit sampling ends after BUDGET_MS; the remaining controls are unsampled. Target sizes carry 1 px of slack.
// Heuristics that cannot be exact have a hook (set it in the same eval, before the file):
//   window.__mobileProbePageScroller = '<selector list>'  the scroll containers that carry the page (replaces the guess)
//   [data-scroll-region] or role=region with a name        an intentional sideways scroll region (never a page scroller)
//   window.__mobileProbeBudget = 4000                      a longer sampling time for a page with many controls
//   window.__mobileProbeOwner = (element) => string       what to fix for this element (its component), added to each name
// There is no hook for targets: the browser decides what a tap reaches.
// Without the hook, a page scroller is a scroll container that holds the main landmark or the h1; only if none does,
// a container at least 90 % of the viewport wide and half as tall. A modal <dialog> limits targets, crowded and
// overlaps to the top-most open one (root.modal names it). A custom modal that is not a <dialog> needs __mobileProbeRoot.
// What a clean page is: SKILL.md, "When is an agent happy?".
// Thresholds follow WCAG 2.2 / Apple HIG / Material; change MIN_* only to match a project's own written rules.
(() => {
  const MIN_TARGET = 44; // px, each side of a tap target's hit area
  const MIN_GAP = 8; // px between neighbouring targets; 0.5 px of slack between two boxes, 1 px where a hit pad's edge is a sampled pixel
  const MIN_TEXT = 12; // px, absolute minimum for any text
  const MIN_BODY = 16; // px, running text on a phone
  const MIN_SECONDARY = 13; // px, short labels and captions
  const MIN_INPUT = 16; // px, below this iOS Safari zooms the page on focus
  const MAX_BARS_SHARE = 0.12; // share of viewport height that the bars at one side may take
  const GRID = 4; // px between hit samples
  const REACH = 32; // px sampled beyond each edge of a control: a hit pad all on one side of a 12 px line grows it that far
  const BUDGET_MS = window.__mobileProbeBudget || 1000; // after it, sampling stops and the cut checks are named in sampling.incomplete
  const LIMIT = 15;

  const t0 = performance.now();
  const late = () => performance.now() - t0 > BUDGET_MS; // one deadline for sampling, crowding and overlaps
  const incomplete = new Set(); // the checks the deadline cut short

  const W = window.innerWidth;
  const H = window.innerHeight;
  const doc = document.documentElement;
  const box = (e) => e.getBoundingClientRect();
  // One getComputedStyle per element: the same ancestors are read for every descendant.
  const styles = new Map();
  const style = (e) => { let s = styles.get(e); if (!s) styles.set(e, (s = getComputedStyle(e))); return s; };
  // What a 1 px clipping box holds is for a screen reader only, whatever its own size.
  const clipCache = new Map();
  const readerOnly = (e) => {
    if (!e || e === document.body) return false;
    let v = clipCache.get(e);
    if (v === undefined) {
      const [r, cs, cuts] = [box(e), style(e), /^(hidden|clip)$/];
      v = (r.width <= 1 && cuts.test(cs.overflowX)) || (r.height <= 1 && cuts.test(cs.overflowY)) || readerOnly(e.parentElement);
      clipCache.set(e, v);
    }
    return v;
  };
  const shownCache = new Map();
  const isShown = (e) => {
    const r = box(e);
    // A 1 px box is a screen-reader-only element (a skip link), not something on screen.
    if (r.width <= 1 || r.height <= 1 || readerOnly(e.parentElement)) return false;
    if (e.checkVisibility) {
      // Also covers an ancestor with display none, visibility hidden or opacity 0 (a closed drawer).
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    } else {
      for (let p = e; p; p = p.parentElement) {
        const cs = style(p);
        if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
      }
    }
    // Inert content cannot be used; aria-hidden with no size is a hidden holder (aria-hidden alone may still paint).
    if (e.closest("[inert]")) return false;
    for (let p = e.closest("[aria-hidden=true]"); p; p = p.parentElement?.closest("[aria-hidden=true]")) {
      const pr = box(p);
      if (pr.width <= 1 || pr.height <= 1) return false;
    }
    return true;
  };
  const shown = (e) => { let v = shownCache.get(e); if (v === undefined) shownCache.set(e, (v = isShown(e))); return v; };
  const tag = (e) => {
    const cls = typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    return `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${cls}`;
  };
  const name = (e) => {
    // <progress> and <meter> have a numeric value, so coerce before trimming.
    const label = String(e.getAttribute("aria-label") || e.innerText || e.value || "").trim().replace(/\s+/g, " ");
    let owner = "";
    try { owner = window.__mobileProbeOwner?.(e); } catch { /* a bad hook names nobody */ }
    return `${tag(e)}${label ? ` "${label.slice(0, 32)}"` : ""}${owner ? ` @${owner}` : ""}`;
  };
  const rect = (e) => {
    const r = box(e);
    return { x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const all = [...document.body.querySelectorAll("*")];
  const decor = (e) => !!e.closest("[aria-hidden=true]"); // aria-hidden decoration is not content to judge

  // Scope: a root narrows the per-element checks; page scroll and bars always look at the whole page.
  const rootSelector = String(window.__mobileProbeRoot || "");
  let rootEl = document.body;
  let rootFound = true;
  if (rootSelector) {
    try { rootEl = document.querySelector(rootSelector); } catch { rootEl = null; }
    if (!rootEl) { rootEl = document.body; rootFound = false; }
  }
  const scoped = rootEl === document.body ? all : all.filter((e) => rootEl.contains(e));

  // Scrollers. An app often scrolls inside one container, not the document, so that container carries the page.
  const scrollsX = (e) => /(auto|scroll)/.test(style(e).overflowX) && e.scrollWidth > e.clientWidth + 1;
  const scrollsY = (e) => /(auto|scroll)/.test(style(e).overflowY) && e.scrollHeight > e.clientHeight + 1;
  const REGION = "[data-scroll-region], [role=region][aria-label], [role=region][aria-labelledby]";
  const scrollable = all.filter((e) => /(auto|scroll)/.test(style(e).overflowY) && shown(e) && !e.matches(REGION));
  let hook = [];
  try { hook = window.__mobileProbePageScroller ? [...document.querySelectorAll(window.__mobileProbePageScroller)] : []; } catch { /* bad selector: use the guess */ }
  let pageList = hook.length ? hook : scrollable.filter((e) => e.matches("main, [role=main]") || e.querySelector("main, [role=main], h1"));
  if (!pageList.length) {
    // No landmark inside any scroller: fall back to size, which cannot tell a tall wide table from an app shell.
    pageList = scrollable.filter((e) => { const r = box(e); return r.width >= W * 0.9 && r.height >= H * 0.5; });
  }
  const pageScrollers = new Set(pageList);
  // An app shell locks the document: content taller than the screen does not make it move. The viewport takes the overflow of
  // html, or that of body where html has none.
  const docFlow = [doc, document.body].map((e) => style(e).overflowY).find((flow) => flow !== "visible");
  const docMoves = doc.scrollHeight > doc.clientHeight + 1 && !/^(hidden|clip)$/.test(docFlow);
  const sideways = (s) => (s === doc
    ? Math.max(0, doc.scrollWidth - W)
    : /(auto|scroll)/.test(style(s).overflowX) ? Math.max(0, s.scrollWidth - s.clientWidth) : 0);
  const pageSideways = Math.max(0, ...[doc, ...pageScrollers].map((s) => (sideways(s) > 1 ? sideways(s) : 0)));
  const scrollers = [
    ...(doc.scrollHeight > doc.clientHeight + 1 || sideways(doc) > 1 ? [{ el: doc, page: true, scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, scrollHeight: doc.scrollHeight, clientHeight: doc.clientHeight }] : []),
    ...all.filter((e) => shown(e) && (scrollsX(e) || scrollsY(e)))
      .map((e) => ({ el: e, page: pageScrollers.has(e), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, scrollHeight: e.scrollHeight, clientHeight: e.clientHeight })),
  ].sort((a, b) => Number(b.page) - Number(a.page));
  // A narrower region that scrolls sideways on purpose (a table, a diagram) may hold wide content; the page may not.
  // The keyboard scrolls it by its own focus or by that of a control inside that it can reach.
  const REACHABLE = "a[href], button:enabled, input:enabled:not([type=hidden]), select:enabled, textarea:enabled, [tabindex]";
  const scrollRegions = all.filter((e) => shown(e) && scrollsX(e) && !pageScrollers.has(e))
    .map((e) => ({ el: name(e), named: ["aria-label", "aria-labelledby"].some((a) => e.getAttribute(a)?.trim()), focusable: e.tabIndex >= 0 || [...e.querySelectorAll(REACHABLE)].some((c) => c.tabIndex >= 0 && shown(c)) }));

  // Sideways overflow: for each element find its page scroller, and whether a region or a clipping ancestor decides.
  const classify = (e) => { // region:true means skip the element (a deliberate scroll region or a hidden holder)
    const r = box(e);
    let cut = null;
    for (let p = e.parentElement; p && p !== doc; p = p.parentElement) {
      if (p === document.body) break; // body overflow-x hidden is the hack to hide a wide child, not a clip to trust
      const ox = style(p).overflowX;
      if (!cut && (ox === "hidden" || ox === "clip")) {
        const pr = box(p);
        // A 1 px clipper is a screen-reader-only holder: what is inside is not on screen at all.
        if (pr.width <= 1 || pr.height <= 1) return { region: true };
        if (r.right > pr.right + 1 || r.left < pr.left - 1) cut = p;
      }
      if (pageScrollers.has(p)) return { home: p, cut };
      if (scrollsX(p)) return { region: true };
    }
    return { home: doc, cut };
  };
  // A declared pan viewport (a map, a graph canvas) moves its content on purpose. touch-action: none alone proves nothing
  // (a draggable card has it): mark the viewport with [data-pan-viewport], or use a known library viewport.
  const PAN = "[data-pan-viewport], .react-flow, .leaflet-container, .mapboxgl-map, .maplibregl-map, .ol-viewport";
  // The pan viewport's own clip, or one around it; a card that clips its text inside a map is a fault.
  const panned = (e, by) => { const pan = e.closest(PAN); return pan !== null && by.contains(pan); };
  const wide = [];
  const clippedSet = [];
  for (const e of all) {
    if (!shown(e) || style(e).position === "fixed") continue;
    const r = box(e);
    const c = classify(e);
    if (c.region) continue;
    const inRoot = scoped === all || rootEl.contains(e);
    if (c.cut) { if (inRoot && !decor(e) && !panned(e, c.cut)) clippedSet.push({ e, by: c.cut }); continue; }
    let past = 0;
    if (c.home === doc) past = Math.max(r.right - W, -r.left);
    else { const x = r.left - box(c.home).left + c.home.scrollLeft; past = Math.max(x + r.width - c.home.clientWidth, -x); }
    if (past > 1) wide.push({ e, past, home: c.home });
  }
  // Report the outermost offenders: a child of a wide element is wide because of it.
  const outermost = (list) => { const set = new Set(list.map((o) => o.e)); return list.filter((o) => { for (let p = o.e.parentElement; p; p = p.parentElement) if (set.has(p)) return false; return true; }); };
  const overflow = outermost(wide).sort((a, b) => b.past - a.past)
    .map((o) => ({ el: o.e, ...rect(o.e), past: Math.round(o.past), ...(o.home === doc ? {} : { scroller: o.home }) }));
  const clipped = outermost(clippedSet).map((o) => ({ el: o.e, ...rect(o.e), by: o.by }));

  // The page scroller is the innermost candidate that really scrolls (an outer shell that does not overflow says nothing
  // about the bottom); one that holds the root or sits inside it wins. Every scroll metric reads this one element.
  const scrolling = [...pageScrollers].filter((e) => e.scrollHeight > e.clientHeight + 1);
  const depth = (e) => { let n = 0; for (let p = e; p; p = p.parentElement) n += 1; return n; };
  const related = scrolling.filter((e) => e.contains(rootEl) || rootEl.contains(e));
  const pageEl = (related.length ? related : scrolling).sort((a, b) => depth(b) - depth(a))[0] || document.scrollingElement || doc;
  window.__mobileProbeScroller = pageEl; // for the caller that walks the page screen by screen
  const pageBox = pageEl === doc || pageEl === document.scrollingElement ? { top: 0, bottom: H, height: H } : box(pageEl);
  const atTop = pageEl.scrollTop <= 1;
  const atEnd = pageEl.scrollTop + pageEl.clientHeight >= pageEl.scrollHeight - 1;
  const stuck = (e, cs) => {
    if (cs.position === "fixed") return true;
    // A sticky box covers content only while it sits on the edge it sticks to.
    let bound = { top: 0, bottom: H };
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (style(p).overflowY !== "visible") { bound = box(p); break; }
    const [t, b, r] = [parseFloat(cs.top), parseFloat(cs.bottom), box(e)];
    return (!isNaN(t) && Math.abs(r.top - (bound.top + t)) <= 1) || (!isNaN(b) && Math.abs(bound.bottom - b - r.bottom) <= 1);
  };
  const isBar = (e) => /^(fixed|sticky)$/.test(style(e).position) && stuck(e, style(e));
  // Fixed to the frame while the page moves: outside the page scroller, or stuck inside it.
  const floats = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) { if (p === pageEl) return false; if (isBar(p)) return true; } return pageEl !== doc && pageEl !== document.scrollingElement; };
  // The page shows between its bars: what is stuck at the scroller's edges covers it.
  const view = { top: pageBox.top, bottom: Math.min(pageBox.bottom, H) };
  const barAt = (y) => { const e = document.elementFromPoint(W / 2, y); return e !== null && !e.contains(pageEl) && floats(e); };
  while (view.top < H / 2 && barAt(view.top + 1)) view.top += 2;
  while (view.bottom > H / 2 && barAt(view.bottom - 2)) view.bottom -= 2;
  // What passes under a bar is beside its buttons only for that scroll position: judged at the end where the page rests against it.
  const passing = (a, b) => { const [fa, fb] = [floats(a), floats(b)]; if (fa === fb) return false; const [bar, page] = fa ? [a, b] : [b, a]; return box(bar).top < H / 2 ? !atTop : !atEnd; };

  // Tap targets: a link inside running text is exempt (WCAG 2.5.8 inline exception), but it needs a name as any control does.
  const EDITABLE = "[contenteditable]:not([contenteditable=false], [contenteditable=inherit])";
  const TAPPABLE = "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [role=checkbox], [role=radio], [role=switch], [role=menuitem], [role=option], [role=combobox], [role=slider], [role=spinbutton], [role=textbox], [role=searchbox], [role=treeitem], " + EDITABLE;
  // An outer element of this kind activates the same thing as the control inside it.
  const CONTROL = "a[href], button, summary, label, [role=button], [role=link], [role=tab], [role=checkbox], [role=radio], [role=switch], [role=menuitem], [role=option]";
  // Inline only counts as prose when the parent holds real text besides its links, not a row of sibling links.
  const inline = (e) => {
    if (e.tagName !== "A" || style(e).display !== "inline" || !e.parentElement) return false;
    let text = e.parentElement.textContent;
    for (const a of e.parentElement.querySelectorAll("a")) text = text.replace(a.textContent, "");
    return text.replace(/\s+/g, " ").trim().length >= 20;
  };
  // A native modal dialog makes everything behind it inert, so only the top-most one is judged.
  let modal = null;
  try { modal = [...document.querySelectorAll("dialog:modal")].pop() || null; } catch { /* no :modal support */ }
  const tapScope = modal || rootEl;
  // A hidden native checkbox gives its hit area to the label around it (or the label[for]), which is what is measured.
  const hitArea = (e) => (e.matches("input[type=checkbox], input[type=radio]")
    ? e.closest("label") || (e.id ? document.querySelector(`label[for="${CSS.escape(e.id)}"]`) : null) || e : e);
  const native = new Map(); // hit area -> the native control it stands for (a name is read from the control)
  const controls = [...tapScope.querySelectorAll(TAPPABLE)].filter((e) => !e.disabled).map((e) => { const a = hitArea(e); if (a !== e) native.set(a, e); return a; })
    .filter((e, i, list) => shown(e) && list.indexOf(e) === i && !list.some((o) => o !== e && o.contains(e) && o.matches(CONTROL)));
  const tappable = controls.filter((e) => !inline(e));

  // Bars: fixed and sticky ones, and the rows an app shell keeps outside the page scroller. Those at one side of the
  // screen may take only a small share of the height together (the union, not the sum).
  const shellRows = [];
  // The page's own scroll container, also on a page short enough not to scroll. Where the document moves, the rows move with it.
  const frame = [...pageScrollers].sort((a, b) => depth(b) - depth(a))[0];
  if (frame && !docMoves) for (let p = frame; p !== document.body && p.parentElement; p = p.parentElement) {
    for (const e of p.parentElement.children) if (e !== p && shown(e) && /^(static|relative)$/.test(style(e).position) && (box(e).bottom <= box(frame).top + 1 || box(e).top >= box(frame).bottom - 1)) shellRows.push(e);
  }
  const barEls = [...all.filter((e) => shown(e) && isBar(e)), ...shellRows]
    .map((e) => { const r = box(e); return { e, w: Math.min(r.right, W) - Math.max(r.left, 0), top: Math.max(r.top, 0), bottom: Math.min(r.bottom, H) }; })
    // A box covering the whole screen is an app shell or a backdrop, not a bar.
    .filter((b) => b.w > W * 0.5 && b.bottom - b.top > 1 && b.bottom - b.top <= H * 0.9);
  const pinnedCache = new Map();
  // Inside a fixed or stuck bar. barEls leaves out a full-screen fixed shell, so scrolled text in an app shell is not "pinned".
  const pinned = (e) => {
    let v = pinnedCache.get(e);
    if (v === undefined) { v = barEls.some((b) => b.e.contains(e)); pinnedCache.set(e, v); }
    return v;
  };
  // The element and those of its ancestors that can clip it: a fixed box is clipped only from its containing block up.
  const HOLDS = ["transform", "translate", "rotate", "scale", "filter", "backdrop-filter", "perspective"];
  const clippers = (e) => {
    const out = [];
    let free = false;
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const cs = style(p);
      if (HOLDS.some((prop) => (cs[prop] || "none") !== "none") || /paint|layout|strict|content/.test(cs.contain) || cs.willChange.split(/,\s*/).some((prop) => HOLDS.includes(prop))) free = false;
      if (!free) out.push(p);
      if (cs.position === "fixed") free = true;
    }
    return out;
  };
  // Only the part of a box that its clipping ancestors leave visible can be seen or tapped.
  const visibleRect = (e, t) => {
    let [l, tp, r, b] = [t.left, t.top, t.right, t.bottom];
    for (const p of clippers(e)) {
      const cs = style(p);
      const pr = box(p);
      if (cs.overflowX !== "visible") [l, r] = [Math.max(l, pr.left), Math.min(r, pr.right)]; // each axis clips on its own
      if (cs.overflowY !== "visible") [tp, b] = [Math.max(tp, pr.top), Math.min(b, pr.bottom)];
    }
    return r - l > 1 && b - tp > 1 ? { left: l, top: tp, right: r, bottom: b } : null;
  };

  // Real hit areas: ask the browser which element a tap at a point reaches. That counts hit pads, and it ignores a
  // control that a sticky bar or a modal covers, with no guess about boxes. Only the viewport can be asked.
  const tapIndex = new Set(tappable);
  const hitCache = new Map();
  let samples = 0;
  const hitAt = (x, y) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    const k = x * 8192 + y;
    let h = hitCache.get(k);
    if (h === undefined) { samples += 1; h = document.elementFromPoint(x, y); hitCache.set(k, h); }
    return h;
  };
  const ownerCache = new Map();
  const ownerOf = (h) => { // the control a tap on h activates, or null
    if (!h) return null;
    let o = ownerCache.get(h);
    if (o === undefined) {
      o = null;
      for (let p = h.matches("input[type=checkbox], input[type=radio]") ? hitArea(h) : h; p; p = p.parentElement) if (tapIndex.has(p)) { o = p; break; }
      ownerCache.set(h, o);
    }
    return o;
  };
  // Sample coordinates along one axis: 1 px inside each edge, every GRID px out to REACH beyond it, coarser across a long span.
  const axis = (a, b) => {
    const out = [];
    for (let v = a - 1; v >= a - REACH; v -= GRID) out.push(v);
    const step = Math.max(GRID, (b - a) / 10);
    for (let v = a + 1; v < b - 1; v += step) out.push(v);
    out.push(b - 1);
    for (let v = b + 1; v <= b + REACH; v += GRID) out.push(v);
    return [...new Set(out.map(Math.round))].sort((p, q) => p - q);
  };
  // Binary search for the exact pixel where the control's hit area ends, between a hit and the miss next to it.
  const refine = (hit, miss, isHit) => {
    while (Math.abs(hit - miss) > 1) { const mid = Math.round((hit + miss) / 2); if (isHit(mid)) hit = mid; else miss = mid; }
    return hit;
  };
  // Returns {eff, near} for a control, or {state} when it cannot be judged: "offscreen" or "covered".
  const measure = (c, r) => {
    const xs = axis(r.left, r.right);
    const ys = axis(r.top, r.bottom);
    const cx = (r.left + r.right) / 2;
    const cy = (r.top + r.bottom) / 2;
    const ext = { l: null, r: null, t: null, b: null };
    const near = new Set(); // other controls a tap in the 44 px square around the centre reaches
    let inside = 0;
    let insideHits = 0;
    for (const y of ys) {
      for (const x of xs) {
        const h = hitAt(x, y);
        if (!h) continue;
        const inBox = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        if (inBox) inside += 1;
        const o = ownerOf(h);
        if (o === c) {
          if (inBox) insideHits += 1;
          if (!ext.l || x < ext.l.x) ext.l = { x, y };
          if (!ext.r || x > ext.r.x) ext.r = { x, y };
          if (!ext.t || y < ext.t.y) ext.t = { x, y };
          if (!ext.b || y > ext.b.y) ext.b = { x, y };
        } else if (o && Math.abs(x - cx) < MIN_TARGET / 2 - 1 && Math.abs(y - cy) < MIN_TARGET / 2 - 1 && !o.contains(c) && !c.contains(o)) near.add(o);
      }
    }
    if (!inside) return { state: "offscreen" };
    if (insideHits / inside < 0.5) return { state: "covered" };
    const isOwn = (x, y) => ownerOf(hitAt(x, y)) === c;
    const edge = (list, p, dir, horizontal) => { // dir -1 looks outward on the low side, +1 on the high side
      const v = horizontal ? p.x : p.y;
      const next = list[list.indexOf(v) + dir];
      if (next === undefined) return v; // the sample sits on the viewport edge
      return refine(v, next, (m) => (horizontal ? isOwn(m, p.y) : isOwn(p.x, m)));
    };
    const eff = {
      left: edge(xs, ext.l, -1, true), right: edge(xs, ext.r, 1, true) + 1,
      top: edge(ys, ext.t, -1, false), bottom: edge(ys, ext.b, 1, false) + 1,
    };
    // A side that leaves the viewport cannot be asked: take the box there.
    if (r.left < 0) eff.left = r.left;
    if (r.right > W) eff.right = r.right;
    if (r.top < 0) eff.top = r.top;
    if (r.bottom > H) eff.bottom = r.bottom;
    return { eff: { ...eff, width: eff.right - eff.left, height: eff.bottom - eff.top }, near };
  };
  // A control the probe cannot hit-test whole at this stop is listed with the reason, never judged: the walk in loop.md (overlapping
  // stops over the document and each inner scroller) brings it in, and one still listed after the last stop is clipped.
  const partial = (c, r) => {
    const v = visibleRect(c, r);
    if (!v || v.right - v.left < r.width - 1 || v.bottom - v.top < r.height - 1) {
      for (const p of clippers(c).slice(1)) {
        const cs = style(p);
        const pr = box(p);
        if ((cs.overflowX !== "visible" && (pr.left > r.left + 1 || pr.right < r.right - 1)) || (cs.overflowY !== "visible" && (pr.top > r.top + 1 || pr.bottom < r.bottom - 1))) return panned(c, p) ? "pan-region" : `clipped-by-${tag(p)}`;
      }
      return "clipped-by-ancestor";
    }
    // At the last stop, or in a fixed box, nothing brings the rest into view.
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) return "cut-by-viewport";
    if (pinned(c)) return false;
    // A bar that really takes the taps over the control (a control painted above it, or a bar with pointer-events none, is reachable).
    const bar = barEls.find((b) => {
      if (b.e.contains(c)) return false;
      const br = box(b.e);
      const [l, rt] = [Math.max(r.left, br.left), Math.min(r.right, br.right)];
      const [tp, bt] = [Math.max(r.top, br.top), Math.min(r.bottom, br.bottom)];
      if (rt - l <= r.width * 0.5 || bt - tp <= 1) return false;
      for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) {
        const h = hitAt(l + (rt - l) * fx, tp + (bt - tp) * fy);
        if (h && b.e.contains(h)) return true;
      }
      return false;
    });
    return bar ? "under-bar" : false;
  };
  const unsampled = [];
  const coveredList = [];
  const hit = []; // {c, r, eff, near}: the controls that could be asked
  for (const c of tappable) {
    const r = box(c);
    // above / below / side: outside the viewport (scroll and run again); budget: in view, cut by the deadline
    const where = r.bottom <= 0 ? "above" : r.top >= H ? "below" : r.right <= 0 || r.left >= W ? "side" : "";
    if (where) { unsampled.push({ el: c, ...rect(c), where }); continue; }
    // Taller than half the page's view (a card that is one link): no stop has it whole, so it is asked as it stands.
    const tall = r.height > pageBox.height / 2;
    // Cut by the page scroller's edge or a bar stuck there: the next scroll stop has it whole.
    const cut = tall || floats(c) ? "" : r.top < view.top - 1 && !atTop ? "above" : r.bottom > view.bottom + 1 && !atEnd ? "below" : "";
    if (cut) { unsampled.push({ el: c, ...rect(c), where: cut }); continue; }
    if (late()) { unsampled.push({ el: c, ...rect(c), where: "budget" }); incomplete.add("targets"); continue; }
    // A control cut by its scroller's edge or half under a bar shows a hit area smaller than its own: it is asked at the stop where it is whole.
    const why = tall ? "" : partial(c, r);
    if (why) { unsampled.push({ el: c, ...rect(c), where: "partial", reason: why }); continue; }
    const m = measure(c, r);
    if (m.state === "covered") coveredList.push({ el: c, ...rect(c) });
    else if (m.state) unsampled.push({ el: c, ...rect(c), where: "below" });
    else hit.push({ c, r, ...m });
  }
  // 1 px of slack: the sampling edge is a pixel, a box edge may be fractional.
  const targets = hit.filter((o) => o.eff.width < MIN_TARGET - 1 || o.eff.height < MIN_TARGET - 1)
    .map((o) => ({ el: o.c, ...rect(o.c), hitW: Math.round(o.eff.width), hitH: Math.round(o.eff.height) }));
  // Rectangle distance: 0 when the areas touch or overlap, diagonal neighbours included.
  // The sampled edge is a whole pixel: where it is within 1 px of the control's own box, use the box, so an 8.0 px gap stays 8.0.
  const snap = (o) => {
    const near = (v, w) => (Math.abs(v - w) <= 1 ? w : v);
    const at = { left: near(o.eff.left, o.r.left), right: near(o.eff.right, o.r.right), top: near(o.eff.top, o.r.top), bottom: near(o.eff.bottom, o.r.bottom) };
    return { ...at, exact: ["left", "right", "top", "bottom"].every((side) => at[side] === o.r[side]) };
  };
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  // One widget only by a stated link: the control names the field (aria-controls) or both sit in one label. Anything else is judged.
  const inField = (a, b) => b.c.matches("input, select, textarea") && inside(a.r, b.r)
    && ((b.c.id && (a.c.getAttribute("aria-controls") || "").split(/\s+/).includes(b.c.id)) || (!!a.c.closest("label") && a.c.closest("label") === b.c.closest("label")));
  const dist = (a, b) => Math.hypot(Math.max(a.left - b.right, b.left - a.right, 0), Math.max(a.top - b.bottom, b.top - a.bottom, 0));
  const fullSize = ({ eff }) => eff.width + 1 >= MIN_TARGET && eff.height + 1 >= MIN_TARGET;
  const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  // A control that keeps its whole box is not robbed by a hit area around it: a button on a card whose link fills the card.
  const robbed = ({ eff, r }) => r.left < eff.left - 1 || r.right > eff.right + 1 || r.top < eff.top - 1 || r.bottom > eff.bottom + 1;
  const reaches = (from, over) => robbed(over) && cross(from.eff, over.r);
  // What a person sees of a control: its box when that is painted, else its content inside the padding.
  const clear = (c) => c === "transparent" || /(rgba|hsla)\(.*,\s*0\)$/.test(c) || /\/\s*0(\.0+)?\)$/.test(c);
  const chrome = (cs) => cs.boxShadow !== "none" || cs.backgroundImage !== "none" || !clear(cs.backgroundColor)
    // A line on one side is a divider, not a frame; a line on both sides is one.
    || [["Right", "Left"], ["Top", "Bottom"]].some((pair) => pair.every((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== "none" && !clear(cs[`border${s}Color`])));
  const drawn = ({ c, r }) => {
    const cs = style(c);
    if (chrome(cs)) return r;
    return { left: r.left + parseFloat(cs.paddingLeft), right: r.right - parseFloat(cs.paddingRight), top: r.top + parseFloat(cs.paddingTop), bottom: r.bottom - parseFloat(cs.paddingBottom) };
  };
  const crowded = [];
  const overlaps = [];
  for (let i = 0; i < hit.length; i += 1) {
    for (let j = i + 1; j < hit.length; j += 1) {
      const [x, y] = [hit[i], hit[j]];
      if (x.c.contains(y.c) || y.c.contains(x.c) || passing(x.c, y.c)) continue;
      // A control that names its field or shares its label is one widget.
      if (inField(x, y) || inField(y, x)) continue;
      const [sx, sy] = [snap(x), snap(y)];
      const d = dist(sx, sy);
      const taken = x.near.has(y.c) || y.near.has(x.c);
      if (d + (sx.exact && sy.exact ? 0.5 : 1) >= MIN_GAP && !taken) continue;
      if (taken || !fullSize(x) || !fullSize(y) || reaches(x, y) || reaches(y, x)) crowded.push({ a: x.c, b: y.c, gap: Math.round(d * 10) / 10 });
      // Two painted boxes that cross: a tap inside the crossing reaches one of them (not a bar or a modal on top).
      const [p, q] = [drawn(x), drawn(y)];
      const [lx, rx] = [Math.max(p.left, q.left), Math.min(p.right, q.right)];
      const [ty, by] = [Math.max(p.top, q.top), Math.min(p.bottom, q.bottom)];
      if (rx - lx <= 2 || by - ty <= 2) continue;
      if (late()) { incomplete.add("overlaps"); continue; }
      let seen = false;
      for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) {
        const o = ownerOf(hitAt(lx + (rx - lx) * fx, ty + (by - ty) * fy));
        if (o === x.c || o === y.c) seen = true;
      }
      if (seen) overlaps.push({ a: x.c, b: y.c, w: Math.round(rx - lx), h: Math.round(by - ty) });
    }
  }

  // Text: every element that holds its own visible text.
  const ownNodes = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && /\S/.test(n.textContent));
  // A modal dialog can sit outside the root; its text must be judged against its own controls.
  const textPool = modal ? [...new Set([...scoped, ...all.filter((e) => modal.contains(e))])] : scoped;
  const texty = textPool.filter((e) => ownNodes(e).length && shown(e));
  const textRects = new Map(); // line boxes of the element's own text, not of its (wider) block box
  for (const e of texty) {
    const rects = [];
    for (const n of ownNodes(e)) {
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) rects.push(r);
    }
    textRects.set(e, rects);
  }
  // Text under a control it is not part of: the title that slides below a button at 320 px. A text line overlaps a
  // control only when a tap inside the visible line, over the control's painted box, reaches the control.
  // The label of a control that already overlaps another control is the same fault, not a second one.
  const hot = new Set(overlaps.flatMap((o) => [o.a, o.b]));
  for (const e of modal ? texty.filter((t) => modal.contains(t)) : texty) {
    for (const t of textRects.get(e)) {
      if (t.bottom <= 0 || t.top >= H || t.right <= 0 || t.left >= W) continue;
      const vt = visibleRect(e, t);
      if (!vt) continue;
      for (const { c, r } of hit) {
        if (late()) { incomplete.add("overlaps"); break; }
        if (c.contains(e) || e.contains(c) || passing(c, e) || [...hot].some((o) => o.contains(e))) continue;
        const d = drawn({ c, r });
        const [l, rt] = [Math.max(vt.left, d.left), Math.min(vt.right, d.right)];
        const [tp, bt] = [Math.max(vt.top, d.top), Math.min(vt.bottom, d.bottom)];
        if (rt - l <= 2 || bt - tp <= 4) continue;
        let n = 0;
        for (let x = l + 1; x < rt; x += GRID) for (const f of [0.25, 0.5, 0.75]) if (ownerOf(hitAt(x, tp + (bt - tp) * f)) === c) n += 1;
        if (n >= 2) overlaps.push({ a: e, b: c, w: Math.round(rt - l), h: Math.round(bt - tp) });
      }
    }
  }

  // Containment: painted text or a box that runs past the card or panel around it. A container is the nearest
  // ancestor with a visible border, background or shadow; an ancestor with its own overflow decides first (a clip
  // is `clipped`, a scroll is on purpose), and so does an out-of-flow box (a badge, a tooltip).
  const selfHolder = (e) => { const cs = style(e); return cs.overflowX === "visible" && cs.overflowY === "visible" && chrome(cs); };
  const holders = new Map();
  const holderOf = (e) => {
    let h = holders.get(e);
    if (h !== undefined) return h;
    const p = e.parentElement;
    if (!p || p === document.body || p === doc) h = false;
    else {
      const cs = style(p);
      if (cs.overflowX !== "visible" || cs.overflowY !== "visible") h = false;
      else if (chrome(cs)) h = p;
      else if (/^(absolute|fixed)$/.test(cs.position)) h = false;
      else h = holderOf(p);
    }
    holders.set(e, h);
    return h;
  };
  // The container search (holderOf) already stops at an ancestor with its own overflow, so a scroller is the boundary:
  // content in it is judged against a card inside it, never against a box outside it. A region role does not scroll.
  // `shown` already leaves out what is invisible or in a 1 px box; these two hide a box that keeps its size.
  const hiddenVisually = (e) => {
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const cs = style(p);
      if (/inset\(50%\)/.test(cs.clipPath) || parseFloat(cs.textIndent) <= -999 || (cs.position === "absolute" && parseFloat(cs.left) <= -999)) return true;
    }
    return false;
  };
  // A line set tighter than its font (a figure at line-height 1) has glyph boxes taller than the line; nothing is painted there.
  const leading = (e, r) => { const line = parseFloat(style(e).lineHeight); return line ? Math.max(0, (r.bottom - r.top - line) / 2) : 0; };
  const escaping = [];
  for (const e of scoped) {
    if (!shown(e) || /^(absolute|fixed)$/.test(style(e).position)) continue;
    if (decor(e) || hiddenVisually(e)) continue;
    // Text is judged against the element itself when it is the painted container, else against the one around it.
    const outer = holderOf(e);
    // Text that its own box cuts is `truncated`, not past the card.
    const own = textRects.has(e) && style(e).overflowX === "visible" ? (selfHolder(e) ? e : outer) : null;
    for (const [c, rs, text] of [[own, textRects.get(e), true], [outer, [box(e)], false]]) {
      if (!c || !rs || (c === e && !text)) continue; // a box is not its own container; its text still is judged against it
      const cr = box(c);
      const past = Math.max(0, ...rs.map((r) => {
        const spare = text ? leading(e, r) : 0;
        return Math.max(r.right - cr.right, cr.left - r.left, r.bottom - cr.bottom - spare, cr.top - r.top - spare);
      }));
      const prev = escaping.find((o) => o.e === e);
      // Up to 2 px is glyph overhang (negative letter-spacing, gradient text), not a spill.
      if (past > 2 && !prev) escaping.push({ e, past, c });
      else if (past > 2 && past > prev.past) Object.assign(prev, { past, c });
    }
  }
  const escapes = outermost(escaping).sort((a, b) => b.past - a.past)
    .map((o) => ({ el: o.e, ...rect(o.e), past: Math.round(o.past), container: o.c }));

  const px = (e) => parseFloat(style(e).fontSize);
  const smallText = texty.filter((e) => px(e) < MIN_TEXT).map((e) => ({ el: e, px: px(e) }));
  const sizeCount = {};
  for (const e of texty) { const k = String(Math.round(px(e) * 10) / 10); sizeCount[k] = (sizeCount[k] || 0) + 1; }
  const textSizes = Object.fromEntries(Object.entries(sizeCount).sort((a, b) => a[0] - b[0]));
  // Running text is what people read for more than a glance. Its owner is the paragraph-like block, so a span inside a
  // long <p> counts by the paragraph; a short label or caption is secondary text with its own lower floor.
  // A pill or badge: a rounded box (radius at least half its height) with a background or a border, on the element or just above it.
  const inPill = (e) => {
    for (let p = e, n = 0; p && p !== document.body && n < 3; p = p.parentElement, n += 1) {
      const cs = style(p);
      const h = box(p).height;
      const corner = cs.borderTopLeftRadius.split(" ").pop(); // the vertical radius
      const radius = parseFloat(corner) * (corner.endsWith("%") ? h / 100 : 1);
      if (h > 0 && radius >= h / 2 && chrome(cs)) return true;
    }
    return false;
  };
  // Words by the language's own rules (a Chinese or Japanese paragraph has no spaces); whitespace only where Intl.Segmenter is missing.
  const segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
  const wordCount = (t) => (segmenter ? [...segmenter.segment(t)].filter((x) => x.isWordLike).length : t.trim().split(/\s+/).length);
  // Text for a screen reader only is not running text: read what is painted.
  const paintedText = (e) => [e, ...e.querySelectorAll("*")].filter((t) => textRects.has(t)).map((t) => ownNodes(t).map((n) => n.data).join("")).join(" ").replace(/\s+/g, " ").trim();
  const BLOCK = "p, li, dd, td, blockquote, figcaption";
  const smallBody = [];
  const smallSecondary = [];
  const seenBlocks = new Set();
  for (const e of texty) {
    const size = px(e);
    if (size >= MIN_BODY) continue;
    const around = e.closest(BLOCK);
    // A small mark in a full-size paragraph (a citation number) is a label: only its own text counts.
    const block = around && around !== e && px(around) >= MIN_BODY ? null : around;
    // Marked as a side note by its author, or drawn on a canvas that zooms.
    if (e.closest(`small, [role=note], ${PAN}`)) continue;
    // Long text is running text wherever it sits; only a short label (3 words or fewer) or a pill or badge from 13 px up is not.
    const words = paintedText(block || e);
    const label = wordCount(words) <= 3 || (size >= MIN_SECONDARY && inPill(e));
    if (!label && words.length > 40) {
      if (block && seenBlocks.has(block)) continue;
      if (block) seenBlocks.add(block);
      smallBody.push({ el: e, px: size });
    } else if (size >= MIN_TEXT && size < MIN_SECONDARY) smallSecondary.push({ el: e, px: size });
  }
  const smallInputs = [...rootEl.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]), select, textarea, " + EDITABLE)]
    .filter((e) => shown(e) && px(e) < MIN_INPUT)
    .map((e) => ({ el: e, px: px(e) }));

  // The new checks share the probe's deadline; one cut short is named in sampling.incomplete.
  const within = (name) => { if (late()) { incomplete.add(name); return false; } return true; };
  // A value broken one letter per line: more than 5 rendered lines (rects on one line are merged: adjacent text nodes
  // give several rects per line), none wider than 2 characters of its font size.
  const letterColumn = texty.filter((e) => {
    if (!within("letterColumn")) return false;
    const rs = [...textRects.get(e)].sort((a, b) => a.top - b.top);
    const lines = [];
    for (const r of rs) {
      const line = lines.find((l) => Math.abs(l.top - r.top) <= 2);
      if (line) { line.left = Math.min(line.left, r.left); line.right = Math.max(line.right, r.right); } else lines.push({ top: r.top, left: r.left, right: r.right });
    }
    return lines.length > 5 && Math.max(...lines.map((l) => l.right - l.left)) < 2 * px(e);
  }).map((e) => ({ el: e, ...rect(e) }));
  // A table cell that breaks inside a word (an `overflow-wrap: anywhere` cell shrinks to one letter). Whole words come first:
  // a token over 24 characters (a hash, a URL) is broken on purpose and is skipped; a token is judged in parts at its
  // legal break points (hyphen, soft hyphen, slash), each part on one line.
  const splitWords = [];
  for (const cell of scoped.filter((e) => /^(TD|TH)$/.test(e.tagName) && shown(e))) {
    if (!within("splitWords")) break;
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
    let split = null;
    for (let n = walker.nextNode(); n && !split && !late(); n = walker.nextNode()) {
      let holder = n.parentElement;
      while (style(holder).display === "contents") holder = holder.parentElement; // it paints, with no box of its own
      if (!shown(holder) || hiddenVisually(holder)) continue;
      for (const m of n.textContent.matchAll(/\S+/g)) {
        if (late()) break;
        if (m[0].length > 24 || /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(m[0])) continue; // CJK may break between any two characters
        let at = m.index;
        for (const part of m[0].split(/(?<=[-\u00AD/])/)) {
          if (part.length > 1) {
            const range = document.createRange();
            range.setStart(n, at);
            range.setEnd(n, at + part.length);
            if (new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top))).size > 1) { split = m[0]; break; }
          }
          at += part.length;
        }
        if (split) break;
      }
    }
    if (late()) incomplete.add("splitWords");
    if (split) splitWords.push({ el: cell, word: split, wrap: style(cell).overflowWrap });
  }
  // A control with no accessible name. Computed by hand: aria-label, aria-labelledby, native label, value or alt, visible
  // content (an aria-hidden or hidden descendant gives nothing; a label hidden on phones is not there), title.
  const content = (n) => {
    if (n.nodeType === 3) return n.textContent;
    if (n.nodeType !== 1 || n.matches("[aria-hidden=true]")) return "";
    const cs = style(n);
    if (cs.display === "none" || cs.visibility === "hidden") return "";
    const label = n.getAttribute("aria-label")?.trim();
    if (label) return label;
    if (n.tagName === "IMG") return n.getAttribute("alt") || "";
    if (n.tagName === "svg" || n.tagName === "SVG") return n.querySelector(":scope > title")?.textContent || "";
    return [...n.childNodes].map(content).join(" ");
  };
  const LABELABLE = "button, input, meter, output, progress, select, textarea";
  const nameOf = (e) => {
    const ids = (e.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ");
    // `labels` is only a NodeList on a labelable element (a form with a field named "labels" shadows it)
    const labels = e.matches(LABELABLE) && e.labels instanceof NodeList ? [...e.labels].map(content).join(" ") : "";
    const own = e.matches("input[type=image]") ? e.getAttribute("alt") : e.matches("input[type=submit], input[type=reset]") ? e.value || e.type : e.matches("input[type=button]") ? e.value : "";
    return [e.getAttribute("aria-label"), ids, labels, own, e.matches("input, select, textarea, [role=textbox], [role=searchbox], [role=combobox], " + EDITABLE) ? "" : content(e), e.title].join(" ").trim();
  };
  const unnamedControls = controls.filter((c) => within("unnamedControls") && !nameOf(native.get(c) || c)).map((c) => ({ el: c, ...rect(c) }));
  // The same heading text twice on the first screen (a page title and the card heading under it).
  const headingCount = {};
  const repeatedHeading = [];
  for (const e of scoped.filter((x) => x.matches("h1, h2, h3, h4, h5, h6, [role=heading]") && shown(x))) {
    if (!within("repeatedHeading")) break;
    const r = box(e);
    if (r.bottom <= 0 || r.top >= H) continue;
    const k = (e.innerText || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!k) continue;
    headingCount[k] = (headingCount[k] || 0) + 1;
    if (headingCount[k] === 2) repeatedHeading.push({ el: e, text: k.slice(0, 40) });
  }
  // A vertical scroller in the root's scope under 40 % of the screen height with much more content, while the page does not
  // scroll apart from it: the document and every page scroller are still, or are the squeezed scroller itself or inside it.
  const pageMoving = [...(docMoves ? [doc] : []), ...[...pageScrollers].filter(scrollsY)];
  const squeezedScroller = scoped.filter((e) => {
    if (!within("squeezedScroller") || !shown(e) || !scrollsY(e) || e.matches("textarea, select, pre")) return false;
    if (pageMoving.some((p) => p !== e && !e.contains(p))) return false;
    const r = box(e);
    return r.top < H && r.bottom > 0 && e.clientWidth >= W * 0.5 && e.clientHeight < H * 0.4 && e.scrollHeight > e.clientHeight * 1.5;
  }).map((e) => ({ el: e, ...rect(e), clientHeight: e.clientHeight, scrollHeight: e.scrollHeight }));

  // Left edges: where each text line starts. Many distinct x values mean nested padding ate the width.
  const edgeCount = {};
  for (const e of texty) {
    const r = textRects.get(e)[0];
    if (!r || r.top > H * 3) continue;
    const x = Math.round(r.left);
    edgeCount[x] = (edgeCount[x] || 0) + 1;
  }
  const edges = Object.entries(edgeCount).map(([x, n]) => ({ x: Number(x), n })).sort((a, b) => b.n - a.n).slice(0, 8);

  const sideShare = (side) => {
    let [covered, edge] = [0, 0];
    for (const b of side.sort((x, y) => x.top - y.top)) {
      covered += Math.max(0, b.bottom - Math.max(b.top, edge));
      edge = Math.max(edge, b.bottom);
    }
    return covered / H;
  };
  const low = (b) => b.top + b.bottom > H;
  const bars = barEls.map((b) => ({ el: b.e, position: style(b.e).position, h: Math.round(b.bottom - b.top), top: Math.round(b.top) }));
  const barsShare = Math.max(sideShare(barEls.filter((b) => !low(b))), sideShare(barEls.filter(low)));

  // A fixed or stuck element is positioned against the viewport, so it can cross the edge without widening the page.
  const vw = window.visualViewport?.width || W;
  const vh = window.visualViewport?.height || H;
  const offscreen = all.filter((e) => shown(e) && isBar(e))
    .map((e) => ({ e, r: box(e) }))
    // Wholly outside is a closed drawer; crossing the edge is the fault.
    .filter(({ r }) => r.right > 0 && r.left < vw && r.bottom > 0 && r.top < vh)
    .map(({ e, r }) => {
      // A bar stuck at a negative inset leaves its first or last rows out of view on purpose.
      const meant = (side) => style(e).position === "sticky" && parseFloat(style(e)[side]) < 0;
      return { e, past: Math.max(r.right - vw, -r.left, meant("bottom") ? 0 : r.bottom - vh, meant("top") ? 0 : -r.top) };
    })
    .filter(({ past }) => past > 1);
  const offscreenFixed = outermost(offscreen).map((o) => ({ el: o.e, ...rect(o.e), past: Math.round(o.past) }));

  // Truncated text: an ellipsis or a clamp that actually cut something.
  const truncated = texty.filter((e) => {
    const cs = style(e);
    // overflow hidden on a box that holds the text cuts it with or without an ellipsis
    return (/^(hidden|clip)$/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1) || (cs.webkitLineClamp !== "none" && e.scrollHeight > e.clientHeight + 1);
  }).map((e) => ({ el: e }));

  // 100vh on a phone ignores the browser toolbars; dvh/svh follow them. Same-origin sheets only.
  const vhRules = [];
  const topLevelParts = (sel) => { // a comma inside :is(...) or [...] does not split the list
    const parts = [];
    let depth = 0;
    let cur = "";
    for (const ch of sel) {
      if ("([".includes(ch)) depth += 1;
      else if (")]".includes(ch)) depth -= 1;
      if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
    }
    return [...parts, cur];
  };
  const matchesNow = (sel) => topLevelParts(sel).some((part) => {
    try { return !!document.querySelector(part.replace(/::[a-z-]+(\(.*\))?\s*$/i, "").trim() || "x-none"); } catch { return false; }
  });
  // Last declaration wins per selector and property: any later non-vh value (dvh, svh, auto) is the fix, a later vh brings the fault back.
  const vhState = new Map();
  const walk = (list) => {
    for (const r of list) {
      try {
        // A rule inside a media or supports block that does not match now never applies.
        if (r.media && !matchMedia(r.media.mediaText).matches) continue;
        if (r.conditionText !== undefined && r.constructor.name === "CSSSupportsRule" && !CSS.supports(r.conditionText)) continue;
        if (r.selectorText && r.style) {
          for (const prop of r.style) {
            const v = r.style.getPropertyValue(prop);
            const important = r.style.getPropertyPriority(prop) === "important";
            const key = `${r.selectorText}|${prop}`;
            // A later normal declaration cannot replace an !important one.
            if (vhState.get(key)?.important && !important) continue;
            if (/\b100l?vh\b/.test(v) && !/\d[ds]vh\b/.test(v)) vhState.set(key, { fault: true, important }); // lvh is vh: both ignore the toolbars
            else if (vhState.has(key) || /\d[ds]vh\b/.test(v)) vhState.set(key, { fault: false, important }); // any later non-vh value replaces it
          }
        }
        if (r.cssRules) walk(r.cssRules);
      } catch { /* one odd rule must not hide the rest */ }
    }
  };
  for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) {
    try { if (!sheet.disabled && (!sheet.media?.mediaText || matchMedia(sheet.media.mediaText).matches)) walk(sheet.cssRules); } catch { /* cross-origin sheet */ }
  }

  for (const [key, { fault }] of vhState) {
    const sel = key.slice(0, key.lastIndexOf("|"));
    if (fault && matchesNow(sel)) vhRules.push(sel.slice(0, 60));
  }

  const viewportMeta = document.querySelector("meta[name=viewport]")?.content || "";
  const directives = {};
  for (const part of viewportMeta.split(/[,;]/)) {
    const [k, ...v] = part.split("=");
    if (k.trim() && v.length) directives[k.trim().toLowerCase()] = v.join("=").trim().toLowerCase();
  }
  const meta = {
    viewport: viewportMeta,
    // Zoom is blocked by user-scalable=no/0 or by a maximum scale under 2 (WCAG 1.4.4 needs 200 %).
    zoomBlocked: ["no", "0"].includes(directives["user-scalable"]) || parseFloat(directives["maximum-scale"]) < 2,
    fitCover: directives["viewport-fit"] === "cover",
  };

  const counts = {
    pageScrollsSideways: Math.round(pageSideways),
    overflow: overflow.length,
    clipped: clipped.length,
    unnamedScrollRegions: scrollRegions.filter((r) => !r.named || !r.focusable).length,
    smallTargets: targets.length,
    crowdedTargets: crowded.length,
    overlaps: overlaps.length,
    escapes: escapes.length,
    smallText: smallText.length,
    smallBody: smallBody.length,
    smallSecondary: smallSecondary.length,
    offscreenFixed: offscreenFixed.length,
    smallInputs: smallInputs.length,
    letterColumn: letterColumn.length,
    splitWords: splitWords.length,
    unnamedControls: unnamedControls.length,
    repeatedHeading: repeatedHeading.length,
    squeezedScroller: squeezedScroller.length,
    distinctEdges: Object.keys(edgeCount).length,
    barsOverShare: barsShare > MAX_BARS_SHARE ? Math.round(barsShare * 1000) / 1000 : 0,
    truncated: truncated.length,
    vhRules: new Set(vhRules).size,
    zoomBlocked: meta.zoomBlocked ? 1 : 0,
  };
  // Elements become readable names only for the lists that are printed.
  const named = (list) => list.slice(0, LIMIT).map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v instanceof Element ? name(v) : v])));
  // Coverage across the scroll stops of one walk. Another layout, scope or page is another walk: what was whole there proves nothing here.
  const walkOf = [W, H, style(doc).fontSize, rootSelector, location.href].join("|");
  if (!(window.__mobileProbeSeen instanceof WeakSet) || window.__mobileProbeWalk !== walkOf) {
    [window.__mobileProbeSeen, window.__mobileProbeWhy, window.__mobileProbeWalk] = [new WeakSet(), new WeakMap(), walkOf];
  }
  for (const o of hit) window.__mobileProbeSeen.add(o.c);
  // Why a control was not whole at the stop where it was in view: the last stop alone would only say "above".
  for (const u of unsampled) if (u.reason || u.where === "budget") window.__mobileProbeWhy.set(u.el, u.reason || "budget");
  for (const u of coveredList) window.__mobileProbeWhy.set(u.el, "covered");
  const unseen = tappable.filter((c) => !window.__mobileProbeSeen.has(c));
  return JSON.stringify({
    ms: Math.round(performance.now() - t0),
    viewport: { w: W, h: H, dpr: devicePixelRatio, coarse: matchMedia("(any-pointer: coarse)").matches },
    root: { selector: rootSelector, found: rootFound, modal: modal ? name(modal) : null },
    counts,
    overflow: named(overflow),
    clipped: named(clipped),
    scrollers: named(scrollers),
    scrollRegions: scrollRegions.slice(0, LIMIT),
    targets: named(targets),
    sampling: { controls: tappable.length, sampled: hit.length, covered: coveredList.length, unsampled: unsampled.length, points: samples, incomplete: [...incomplete], unsampledList: Object.fromEntries(["above", "below", "side", "budget", "partial"].map((w) => [w, named(unsampled.filter((u) => u.where === w))])) },
    scroller: pageEl === doc || pageEl === document.scrollingElement ? "document" : tag(pageEl),
    coverage: { controls: tappable.length, seen: tappable.length - unseen.length, unseen: unseen.length, unseenList: named(unseen.map((c) => ({ el: c, ...rect(c), why: window.__mobileProbeWhy.get(c) || "never in view" }))) },
    scrollTop: Math.round(pageEl.scrollTop), scrollHeight: pageEl.scrollHeight, clientHeight: pageEl.clientHeight,
    crowded: named(crowded),
    overlaps: named(overlaps),
    escapes: named(escapes),
    smallText: named(smallText),
    smallBody: named(smallBody),
    smallSecondary: named(smallSecondary),
    offscreenFixed: named(offscreenFixed),
    textSizes,
    smallInputs: named(smallInputs),
    letterColumn: named(letterColumn),
    splitWords: named(splitWords),
    unnamedControls: named(unnamedControls),
    repeatedHeading: named(repeatedHeading),
    squeezedScroller: named(squeezedScroller),
    edges,
    bars: { share: Math.round(barsShare * 100) / 100, list: named(bars) },
    truncated: named(truncated),
    vhRules: [...new Set(vhRules)].slice(0, LIMIT),
    meta,
  }, null, 1);
})();
