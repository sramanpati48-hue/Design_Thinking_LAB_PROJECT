# CampusCart — Design Direction

The visual contract for the product. Change it here first, then in code.

---

## The idea

**A listing is a drawing-sheet title block.**

Every engineering drawing sheet ends in a bordered block in the corner: labelled
cells, hairline rules, name, roll number, date, scale. Every student who will
use CampusCart has filled one in by hand, dozens of times.

A second-hand listing holds exactly that kind of information — what it is, what
condition it is in, what it costs, who is passing it on, when. So the listing
card *is* a title block. The structure carries meaning rather than decorating
it, and it comes from the user's own world rather than from a component
library.

The surrounding world is the rest of the stationery: vellum paper, a faint
graph grid, bottle-green ink the colour of a lab record book cover, a library
date stamp in violet, marigold for the things that matter.

### What this is not

Deliberately avoided, because they are what every generated marketplace looks
like:

- Cream `#F4F1EA` backgrounds with a terracotta `#D97757` accent and a
  high-contrast serif display.
- Identical rounded cards, one radius everywhere, the same soft grey shadow
  under each.
- Tracked-out ALL-CAPS eyebrow labels above headings.
- Meta strings joined with middle dots, and `→` glued onto button text.
- Tinted near-black (`#111`) standing in for a real colour.

---

## Colour

Bottle green and marigold. The pairing is ordinary in an Indian street and
almost unused in software, which is the point. Green is not decorative here —
the project's own premise is reducing waste by reusing what already exists.

| Token | Hex | Role |
|---|---|---|
| `--paper` | `#F5F6F1` | Page. Vellum — cool-neutral, deliberately not cream |
| `--paper-raised` | `#FFFFFF` | Sheets and cards sitting on the page |
| `--ink` | `#15302A` | Primary text. Bottle green-black, a lab record book cover |
| `--ink-soft` | `#4A5F57` | Secondary text, labels |
| `--ink-faint` | `#5F6E65` | Labels, metadata, placeholders |
| `--rule` | `#CBD6CC` | Hairlines, borders, title-block dividers |
| `--grid` | `#E2E8E1` | The graph-paper grid, barely there |
| `--marigold` | `#9D6A0B` | Primary action, the one warm thing |
| `--marigold-wash` | `#FBF2DC` | Marigold at low opacity, for fills |
| `--stamp` | `#6B4EA8` | Library-stamp violet. Status only: reserved, sold |
| `--stamp-wash` | `#F0ECF9` | Stamp fill |
| `--alert` | `#A8322F` | The red margin rule. Destructive and errors only |

Dark mode is reachable two ways: it follows the OS by default, and a
three-way control in the header (light / system / dark) overrides it. Three
options rather than a switch, because a switch can only say light or dark —
the moment anyone touches it the site stops following the OS with no way back.

Dark mode inverts to the record-book cover itself: `--ink` becomes the surface,
paper becomes the text. Marigold holds its contrast; violet lightens.

**Rule:** marigold marks *selection and intent*, and nothing else:

- the one primary action on a screen,
- the active navigation item,
- a checked radio, checkbox or focus ring,
- the single hero price on a product page.

There is one primary action per screen. On browse that is **Search**, so
"Apply filters" is an outline button — two filled marigold buttons in one
view means neither is primary.

A list of records is the exception that proves it. On the orders page and
the seller dashboard every row carries its own lead action — pay this
seller, confirm this pickup — and there is no honest way to pick one of them
as the page's primary. Filling each in marigold would carpet the screen in
it and the colour would stop meaning anything. So in a repeated record list
the lead action takes the **outline marigold** treatment: marigold rule and
marigold text on the wash, never the solid fill. The fill stays reserved for
a screen that genuinely has one decisive action — the cart has exactly one,
and it is "Place order".

Two of these values were darkened after an audit, and the reason is worth
keeping. `--marigold` began at `#C98A12`, which gave white text on a filled
button a contrast ratio of 2.9:1 against a required 4.5:1 — the one colour
carrying every primary action could not legibly carry text. `--ink-faint`
began at `#7C8D85` and reached 3.5:1 on white, which would be fine for
decoration and is not fine for labels and metadata, which are content. Both
now clear 4.5:1 on all three paper tones. The deeper marigold also reads
more like ink than like a highlighter, which suits the brief better than the
original did.

In a listing grid, prices are set in `--ink`. A grid of marigold prices is
decoration rather than emphasis, and it leaves nothing for the button to say.

---

## Type

| Role | Family | Why |
|---|---|---|
| Display | **Bricolage Grotesque** | Variable width and weight, letterforms slightly irregular by design. Bricolage means built from whatever is at hand, which is the product's entire thesis. |
| Interface and body | **Instrument Sans** | Quietly condensed, workmanlike, gets out of the way. |
| Codes only | **JetBrains Mono** | Exactly three uses: the pickup code, roll numbers, order references. These are read aloud or copied digit by digit, so unambiguous figures earn their keep. Nowhere else. |

Scale, after Bringhurst — a modular 1.25 ratio, rounded to usable pixels:

```
display   clamp(2.25rem, 1.55rem + 3.3vw, 4.5rem)  Bricolage, wght 700, tight -0.03em
h1        2.25rem   Bricolage 600
h2        1.5rem    Bricolage 600
h3        1.125rem  Instrument Sans 600
body      1rem / 1.6
small     0.875rem
label     0.75rem   Instrument Sans 500, +0.02em — sentence case, never all caps
```

Body copy stays under 72 characters per line. Prices and quantities use
`font-variant-numeric: tabular-nums` so columns align.

---

## Layout

Content sits on a **sheet**: a white surface on the vellum page, bounded by a
hairline and a second rule 4px inside it — the double border of a drawing
sheet. The page itself carries a 24px graph grid at very low contrast, visible
only in the margins.

Everything is **left-aligned**, the hero included. Drawing sheets are, and a
centred hero over a wide measure is the default every generated marketplace
reaches for. There is no exception.

```
┌──────────────────────────────────────────────────────┐
│ ┌──────────────────────────────────────────────────┐ │
│ │  CampusCart              Browse  Sell  Cart  ⌄   │ │
│ ├──────────────────────────────────────────────────┤ │
│ │                                                  │ │
│ │     Someone on your campus already               │ │
│ │     owns the book you need.                      │ │
│ │                                                  │ │
│ │     ┌────────────────────────────────────────┐   │ │
│ │     │ Search 69 things students are passing  │   │ │
│ │     └────────────────────────────────────────┘   │ │
│ │                                                  │ │
│ │     Textbooks · Calculators · Lab · Hostel       │ │
│ ├──────────────────────────────────────────────────┤ │
│ │  Listed this week                                │ │
│ │  ┌────────────┐ ┌────────────┐ ┌────────────┐    │ │
│ │  │   image    │ │   image    │ │   image    │    │ │
│ │  ├────────────┤ ├────────────┤ ├────────────┤    │ │  ← title block
│ │  │ Title      │ │ Title      │ │ Title      │    │ │
│ │  ├──────┬─────┤ ├──────┬─────┤ ├──────┬─────┤    │ │
│ │  │ ₹420 │Good │ │ ₹950 │New  │ │ ₹260 │Fair │    │ │
│ │  ├──────┴─────┤ ├──────┴─────┤ ├──────┴─────┤    │ │
│ │  │ CSE · 21BCS│ │ ECE · 22BEC│ │ ME · 20BME │    │ │
│ │  └────────────┘ └────────────┘ └────────────┘    │ │
│ └──────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
```

**The title block.** The lower half of a listing card is a cell grid with
hairline dividers, not a stack of paragraphs. Price and condition share a row;
the seller's department and roll-number prefix sit beneath. Cells are separated
by `--rule`, never by whitespace alone.

### Elevation — revised

The original rule here read: radii stay at 3px, **no drop shadows anywhere**,
elevation communicated by the hairline and the paper tone alone. It was
coherent on paper and wrong on a screen. Built out across ten pages it did not
read as restraint, it read as unfinished — every surface in the same plane,
nothing to say which things were objects you could pick up and which were just
regions of the page. The client's word was "very bad", and they were right.

The revision keeps the identity and adds the third dimension:

| | |
|---|---|
| `--radius` | **10px** (was 3px). Softer cut, still short of the 16–20px pill that makes every site look like every other site. |
| `--elev-1 … --elev-3` | Resting, hovered, floating. Each is a **pair** — a tight contact shadow that anchors the object, and a wide ambient one that gives it height. A single blurred shadow always looks like a sticker. |
| `--elev-sheet` | Three layers under the page sheet itself, so it sits above the graph grid. |
| `--edge-light` | A 1px highlight along the top edge. In the dark theme this does most of the work, because a shadow on a `#12241f` surface has almost nothing left to darken. |

Shadows are mixed from `--ink`, never from black. A neutral grey shadow under a
bottle-green interface reads as dirt; a shadow carrying a trace of the surface
above it reads as depth.

**Three primitives, and the distinction between them is the point.**

- `raised` / `raised-interactive` — an object **on** the sheet. Border, radius,
  `--elev-1`, lifting 2px to `--elev-2` on hover.
- `control` — a form field, pressed **into** the sheet. Same radius, but an
  inset shadow instead of a drop shadow.
- `pressable` — a button, an object that goes **down** when pushed. Lifts 1px
  on hover (not 2px: a control you are about to click should not move far
  enough to chase), and on `:active` loses the edge light entirely, which is
  most of what makes a press feel like a press.

Get the first two the wrong way round and a form reads as a row of buttons.

**The tilt.** Listing cards lean toward the pointer: `rotateX`/`rotateY` to a
maximum of **5°**, a lift, and a specular highlight tracking the cursor. All
three together, or it reads as cheap — rotation on its own looks like a bug.
Past about 7° the text on the far edge blurs under the GPU's sampling and the
card becomes a gimmick.

`perspective` is set per card, not on the grid. A shared parent perspective
gives every card one vanishing point, so the ones at the edges shear away from
the viewer and look broken.

It turns itself off in three cases: `prefers-reduced-motion` (a plane rotating
under the cursor is exactly the motion that setting exists to prevent),
`hover: none` (on a touchscreen there is no hover to leave, so the card would
stay tilted after a tap), and while anything inside it has keyboard focus
(tilting a card someone is tabbing through moves the focus ring out from under
them).

**The hero stack.** The newest listing sits on two more sheets, each turned a
little further and dropped a little lower — the top of a pile of things people
are passing on, rather than one box floating alone. Both are `aria-hidden`
with no pointer events and no content to announce.

---

## Motion

**One timing vocabulary**, in `src/lib/motion.ts`, imported by everything that
moves. Scattered durations are what make an interface feel built by several
people: a 200ms hover beside a 500ms reveal reads as carelessness even when
nobody can say why. `EASE_OUT` is `[0.22, 1, 0.36, 1]` — fast at the start,
settling at the end, the curve of something arriving rather than being
dragged.

| | |
|---|---|
| Hero | Staggered on mount — headline, paragraph, search, stats, then the card. `whileInView` here would race the first paint. |
| Grids | Staggered on scroll, 60ms apart — the point where a grid reads as *dealt out* rather than *slow to load*. |
| Reveals | 20px of travel, not the 50px most examples use. A long slide looks dramatic on one hero and ridiculous across sixty listings. |
| Header | Sticky; past 24px it tightens, blurs and gains a shadow. Not 0px — at zero it flickers while a trackpad nudges the page. |
| Progress | A marigold hairline on `scaleX` through a spring, so it lags the scroll and catches up. Never `width`, which lays out the document every frame. |
| Cards | Photograph scales 1.06 inside a fixed frame. Scaling the card would reflow the grid. |
| Nav | Underline wipes in on `scaleX` from a left origin. |

Everything animated is `opacity` or `transform` — both composited, so no
layout and no paint. Measured over a full-page scroll: median frame 16.7ms,
p95 16.8ms, worst 17.2ms, nothing below 30fps.

**Reveals are guaranteed in three independent ways**, because the failure mode
is not an unwanted animation — every reveal starts at `opacity: 0`, so if the
mechanism that brings it back ever fails, the page is permanently blank:

1. The components branch on Motion's `useReducedMotion` and render plain
   elements with no initial state.
2. A CSS rule inside `@media (prefers-reduced-motion: reduce)` forces
   `[data-reveal]` visible with `!important`.
3. A `<noscript>` rule in the root layout does the same for a reader whose
   JavaScript has not arrived.

A correctness guarantee this consequential should not rest on one code path.

One orchestrated moment, then restraint.

**On the first page of a session:** the rule under the header draws itself
left to right over 340ms, then fades to leave the ordinary hairline. It is the
sheet being ruled before anything is written on it.

It was going to be the whole sheet's border — top, right, bottom, left. On any
real page the sheet is taller than the window, so three of those four sides
would have drawn off-screen. One line that is always seen beats four that are
not.

Everywhere else, motion only answers something the user did:

- Add to cart: the item's thumbnail travels to the cart, 240ms, `ease-out`.
- Reserve an item: the status chip stamps on — scale 1.06 → 1, 180ms. It should
  feel like a rubber stamp hitting paper.
- Pickup code reveal: digits settle in sequence, 40ms apart.
- Dialogs and sheets: 160ms, `ease-out` in, `ease-in` out.

No fade-and-slide-up on every section. No hover lift on every card — cards get
a border-colour change and nothing more.

All of it sits behind `prefers-reduced-motion`, where transforms become
opacity-only and the border-draw is skipped entirely.

---

## Copy

Plain, specific, in the student's own register. Never salesy.

| Instead of | Write |
|---|---|
| "Submit listing" | "Put it up for sale" |
| "Transaction completed" | "Handed over" |
| "No results found" | "Nothing matching that yet. Try a broader search, or tell us what you're after." |
| "Add to Cart →" | "Add to cart" |
| "Item unavailable" | "Someone reserved this a few minutes ago" |

Buttons name what happens and keep the same word all the way through: a
**Reserve** button produces a **Reserved** chip. Errors say what went wrong and
what to do next, and never apologise.

Prices are written `₹420`, with no decimal places. Rupees do not need paise in
a second-hand market, even though the database stores them.

---

## Quality floor

Not negotiable, and not announced in the UI:

- Works down to 360px wide.
- Visible keyboard focus on every interactive element — a 2px marigold ring.
- Text contrast meets WCAG AA; `--ink` on `--paper` is well past it.
- Colour never carries meaning alone. Status chips pair their colour with a
  word.
- `prefers-reduced-motion` respected everywhere.
- Every image has real alternative text drawn from the listing title.
