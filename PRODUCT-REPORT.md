# CampusCart — Product Report

A college-exclusive marketplace where students buy and sell the things a
semester leaves behind: textbooks, calculators, lab equipment, electronics,
stationery, bags and hostel essentials.

---

## 1. The problem

Every semester ends the same way. A student finishes Strength of Materials and
the book goes on a shelf. The scientific calculator bought for one paper is
never opened again. The lab coat, the drafter, the kettle, the mattress bought
in first year — all of it still works, none of it is wanted, and almost none of
it is worth the effort of selling.

Meanwhile a junior two floors down is buying the same book new.

The existing options all fail for different reasons:

| Option | Why it fails on campus |
|---|---|
| General marketplaces (OLX, Facebook) | No notion of "same campus". A ₹300 book is not worth meeting a stranger across the city for. |
| E-commerce (Amazon, Flipkart) | Shipping and packaging cost more than the item. Nobody ships a used kettle. |
| WhatsApp groups and notice boards | No search, no history, no record. A listing is lost under forty messages by evening. |
| Seniors' informal handover | Only reaches people you already know. |

The gap is a **trusted, searchable, campus-scoped** place to do this — where
both sides are verified students, the item is a short walk away, and the whole
exchange can be done between two classes.

---

## 2. Design thinking process

### Empathise

Field observations from campus life shaped three findings that drove the
design more than any feature request:

1. **Trust is local, not global.** A student will buy from someone whose roll
   number and branch they can see, who they can meet at the library gate. Star
   ratings from strangers do not substitute for this.
2. **The item is already nearby.** Delivery is not a feature to build — it is a
   problem that disappears if both parties are on the same campus.
3. **Money is the awkward part.** Students already pay each other constantly by
   UPI and cash. They do not want a platform holding their money, and they do
   not want to wait for a settlement.

### Define

> A verified student needs a way to find second-hand items owned by other
> students on their own campus, and to arrange a safe hand-over, because
> shipping and stranger-trust make general marketplaces useless at this price
> point and this distance.

Two constraints were fixed at this stage and never relaxed:

- **The platform never touches money.** (See §5 — this is a legal constraint,
  not a preference.)
- **A seller's personal contact details are never public.**

### Ideate

Options weighed for the hand-over, which is the heart of the product:

| Idea | Outcome |
|---|---|
| Platform-held escrow | **Rejected.** Requires a payment aggregator licence and per-seller KYC. Not available to student sellers. |
| Delivery by campus volunteers | **Rejected.** Adds a third party, a liability and a scheduling problem to a two-minute walk. |
| Pure classifieds, no order state | **Rejected.** Without a reservation, two buyers turn up for one calculator. |
| **Reservation + pickup code** | **Chosen.** Locks the item, proves the hand-over, keeps money peer-to-peer. |

### Prototype

The working system described in §3 and §4.

### Test

Verification is described in §7 — the race condition, access control, upload
hardening and the campus gate are each tested explicitly rather than assumed.

---

## 3. How it works

The pickup-code handshake replaces payment as the backbone of the order
lifecycle. It is what makes an order mean something without an escrow account.

1. A buyer browses or searches and adds items to a cart. **The cart is soft
   intent** — two students may hold the same calculator at once. Locking at
   cart-add would let anyone freeze stock for free.
2. At checkout the system opens a transaction, takes a row lock on every
   product, re-checks that each is still available, flips them to `RESERVED`
   and creates the order. If anything has gone in the meantime, the whole
   transaction aborts and the buyer is told exactly which item went.
3. The order splits into **one sub-order per seller**, because a cart of three
   items from three students is three separate meetings.
4. Each sub-order generates a **six-digit pickup code**. Only its hash is
   stored; the plaintext is shown to the buyer once.
5. Only now is the seller's phone number revealed, along with a suggested
   public meeting point from a fixed campus list.
6. The buyer's order page offers a **UPI deep link** that opens their own UPI
   app and pays the seller directly. Cash is equally valid.
7. They meet. The buyer reads out the code, the seller types it in. The
   sub-order completes, the product is marked sold, and both can rate each
   other.

Reservations expire after 48 hours. A scheduled sweep returns expired items to
the catalogue and notifies both sides, so nothing is locked up by a buyer who
changed their mind.

---

## 4. What is built

| Area | Delivered |
|---|---|
| Accounts | Email OTP sign-in, campus email domain allowlist, roll-number format check, admin approval queue |
| Catalogue | 8 top-level categories with sub-categories, 64 seeded listings, 101 product photographs |
| Discovery | Full-text search with typo tolerance, faceted filters (category, price, condition, branch), four sort orders |
| Selling | Multi-image upload, re-encoding, EXIF stripping, edit and withdraw |
| Buying | Server-persisted cart, transactional checkout, per-seller sub-orders, pickup codes, UPI deep links |
| Accounts & history | Buyer order history, seller dashboard, code verification, notifications |
| Trust & safety | Report button on every listing, admin moderation queue, audit log, seller ratings |
| Platform | Rate limiting, security headers, content security policy, scheduled expiry sweep |

**Scale of the codebase:** 138 TypeScript/TSX files, ~46,400 lines, 17 database
models, 7 enums, 14 routes, 9 server-action modules, 20 production
dependencies.

---

## 5. The money decision

**CampusCart never holds, routes or touches money.** This is the single most
consequential decision in the product and it is a legal one.

The RBI Master Direction on Payment Aggregators treats "collect from the buyer,
settle to the seller" as payment aggregation. That requires a licence and
per-seller KYC, and the same direction states that a payment aggregator shall
not carry on marketplace business. Student sellers cannot realistically be
KYC'd, and a college project cannot hold a licence.

So the platform is a **broker, not a processor**. It matches buyer and seller,
reserves the item, and proves the hand-over. Money moves peer-to-peer by UPI or
cash, outside the system. There is deliberately no payment or transaction table
in the schema.

This is both legally clean and the better product: students already pay each
other this way, and nobody waits for a settlement.

---

## 6. Architecture

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js 16 (App Router) | Server Components for reads and server actions for writes means no separate API surface to build or secure |
| Language | TypeScript | |
| Database | PostgreSQL 17 | Full-text search and trigram fuzzy matching are built in, so no separate search service |
| ORM | Prisma 7 | |
| Auth | Better Auth | Email OTP, owns its own tables |
| Styling | Tailwind CSS 4 | |
| Images | Cloudinary in production, local disk in development, behind one interface | The demo runs with no network |

### Data model

17 models. The shape that matters:

```
User ──1:N── Product ──1:N── ProductImage
 │              │
 │              └──N:1── Category (self-referencing, two levels)
 │
 ├──1:N── CartItem   ──N:1── Product
 ├──1:N── Order ──1:N── SubOrder ──1:N── OrderItem ──N:1── Product
 ├──1:N── Notification
 ├──1:N── Review
 └──1:N── Report
```

Three decisions worth defending:

- **Order → SubOrder → OrderItem.** A cart can hold items from three sellers.
  Each seller has their own code, their own meeting and their own completion
  state, so one checkout must split per seller. Flattening this to
  `Order → OrderItem` is the usual mistake, and it makes the order status
  column meaningless.
- **Quantity is effectively always one.** Used goods are unique, which is why
  the reservation lock matters so much.
- **Price is snapshotted onto the order item.** If a seller edits the price
  after an order is placed, the order keeps the agreed price.

---

## 7. Security

| Risk | Mitigation |
|---|---|
| Alumni keeping college email for life | Email domain allowlist **plus** roll-number format check. Domain alone does not prove enrolment. |
| Insecure direct object reference — editing another student's listing | Every mutation scopes by owner **in the query** (`where: { id, sellerId: session.user.id }`), never fetch-then-check |
| Price tampering at checkout | Price is always re-read from the database server-side, never trusted from the client |
| Malicious uploads | Magic-byte validation rather than file extension, 5 MB cap, six images per listing, SVG rejected |
| **Location leakage from photos** | Every image is re-encoded to strip EXIF. Phone photos taken in a hostel room carry GPS coordinates; publishing those next to a student's name is a genuine safety problem, not a theoretical one |
| Brute force on OTP, login, listing creation | Rate limits per IP and per user, enforced in the database |
| Cross-site scripting | Content Security Policy with a per-request nonce and `strict-dynamic`; no `unsafe-inline` for scripts |
| Personal detail exposure | Phone, UPI ID and hostel are never on a public listing. They appear only on the order page once an order exists |
| Unsafe meetings | Meeting points come from a fixed allowlist of public campus locations. Room numbers are never shown |
| Abuse | Report button on every listing, admin moderation queue, audit log of all admin actions |

### Verification performed

- **Reservation race:** two concurrent checkouts fired at the same product.
  Exactly one succeeds; the other receives a clear "just sold" error.
- **Access control:** signed in as student A, attempted to edit and delete
  student B's listing by ID through a direct server-action call. Both refused.
- **Upload:** a PHP file renamed `.png` was rejected; a GPS-tagged JPEG was
  accepted and stored with EXIF removed.
- **Campus gate:** a `gmail.com` registration was rejected; a valid institute
  address was accepted after OTP.
- **Full purchase path:** list → search → cart → order → code → complete, with
  the product ending as sold.
- **Accessibility:** automated audit across 10 pages in both light and dark
  themes, zero violations. Keyboard-only traversal of the whole purchase path.
- **Reduced motion:** every animation degrades to a static state rather than
  disappearing.
- **Production build:** security headers, CSP nonce propagation and console
  cleanliness verified against a real production server, not the dev server.

---

## 8. Design

The interface is built around a single idea: **a sheet of engineering graph
paper**. It is the one surface every student in the building already works on,
and it gives the product a visual identity that is not another blue dashboard
or a sterile e-commerce clone.

- **Surface.** Content sits on a warm vellum sheet with a faint grid, a
  hairline double border and a paper grain, raised off the page with a
  four-step elevation scale.
- **Colour.** Eight accents, one per category, drawn from the campus and
  stationery vernacular — drafting ink, solder mask, copper sulphate, clay —
  rather than an evenly spaced hue wheel. Colour carries information: a
  listing card, its badge and its category tile all read
  in the same hue, which makes a mixed grid scannable before a word is read.
  Every one of the sixteen values (eight hues, two themes) clears WCAG AA as
  text on all six surfaces.
- **Type.** A grotesque for display, a sans for body, a mono reserved for
  pickup codes and order references, and one serif used in exactly one place:
  the product word that rotates in the headline.
- **Product imagery.** Real photographs, chosen by matching each listing's
  title and committed to the repository rather than hot-linked, so the
  catalogue survives with no network. They are drawn from a source whose
  licence permits redistribution and commercial use without attribution;
  manufacturer and retailer product shots do not, and this repository is
  public. Where a product type has several photographs the choice is derived
  from the listing's storage key, so a grid of forty textbooks is not forty
  copies of one image and a listing never changes picture between runs.
- **Motion.** One orchestrated moment — the rotating word in the headline —
  plus feedback that answers a user's own action. Scroll performance is
  measured, not assumed: 16.7 ms median frame, zero dropped frames.

Everything degrades: no JavaScript still renders content, reduced motion is
honoured throughout, and the accessibility audit is clean in both themes.

---

## 9. Limitations and next steps

**Known limitations**

- The institute email domain and roll-number format are configuration and must
  be set for a real deployment.
- Buyer↔seller messaging is not built; notifications cover the current scope.
- The review model exists and ratings are seeded, but the reviewing interface
  is not yet exposed.
- Dispute resolution is manual, through the admin queue.

**Next**

1. Expose the review flow after a completed pickup.
2. In-app messaging, scoped to an existing order so it cannot be used for cold
   contact.
3. Saved searches with a notification when a matching book is listed — the
   highest-value feature for buyers, who are usually looking for one specific
   title.
4. A "wanted" board, inverting the marketplace for items nobody has listed yet.

---

## 10. Running it

```bash
npm install
npm run db          # starts a local PostgreSQL
npm run db:migrate
npm run db:seed
npm run dev
```

`npm run prod` builds and serves a production build on port 3001, which is
where the strict Content Security Policy is active. Deployment notes,
environment variables and the viva walkthrough are in `README.md`.
