# CampusCart

A college-exclusive marketplace where verified students buy and sell used
academic and hostel items — textbooks, calculators, lab equipment, electronics,
stationery, bags — within their own campus.

Buyer and seller meet on campus and settle in cash or UPI. **The platform never
holds money.** Under the RBI Master Direction on Payment Aggregators,
collecting from buyers and settling to sellers is payment aggregation, which
requires a licence and per-seller KYC. Instead CampusCart brokers the deal,
reserves the item, and proves the handover with a one-time pickup code.

---

## Running it

You need **Node 22+**. Nothing else — no Docker, no Homebrew, no database to
install, no accounts to create.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Then generate an auth secret and paste it into `BETTER_AUTH_SECRET`:

```bash
openssl rand -base64 32
```

**Terminal 1** — PostgreSQL 17, run from inside the repo:

```bash
npm run db
```

**Terminal 2** — migrations, demo data, then the app:

```bash
npm run db:migrate && npm run db:seed && npm run dev
```

Open http://localhost:3000.

### Demo accounts

All seeded accounts share the password `campuscart-demo-99`.

| Account | Role |
|---|---|
| `asha.rao@students.example.edu.in` | Admin |
| `rahul.menon@students.example.edu.in` | Student |
| `priya.nair@students.example.edu.in` | Student |

Sign-up emails are not sent in development. `EMAIL_PROVIDER=console` prints the
one-time code straight to Terminal 2, so the whole verification flow works
offline.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run db` | Local PostgreSQL 17 (leave running) |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Reset and reload demo data |
| `npm run db:studio` | Browse the database in a GUI |
| `npm run db:nuke` | Delete the local cluster entirely |
| `npm run docs:erd` | Regenerate the ER diagram and schema DDL |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint |
| `npm run test:race` | Two concurrent checkouts for one item — exactly one must win |
| `npm run test:upload` | Upload hardening: disguised files, SVG, size cap, EXIF stripping |
| `npm run test:expiry` | Reservation warnings and expiry, including idempotency |
| `npm run test:ratelimit` | Rate limiting, including a concurrent burst |
| `npm run audit:a11y` | Serve axe-core from the dev server to audit a page; `-- --clean` removes it |

---

## Stack

| | |
|---|---|
| Next.js 16.5 (App Router) | Server Components for reads, Server Actions for writes |
| React 19.3 · TypeScript | |
| PostgreSQL 17 | Full-text search and `pg_trgm` fuzzy matching, no search service |
| Prisma 7.10 | Pinned exactly — `npm i prisma` pulls an 8.0 release candidate |
| Better Auth 1.7 | Email + password with one-time-code verification |
| Tailwind 4 · shadcn/ui | |
| Motion 15 | The library formerly called Framer Motion |
| Zod 4 | One schema validates the form and the Server Action |

**Local database.** `npm run db` starts a real PostgreSQL 17 through
`embedded-postgres`, which ships the official binaries. Data lives in
`.pgdata/` (gitignored). The full feature set is available, including
`SELECT ... FOR UPDATE` row locking, which checkout depends on.

---

## Documentation

- [`docs/er-diagram.md`](docs/er-diagram.md) — ER diagram, enums, foreign keys,
  check constraints, indexes and triggers. Generated from the live database.
- [`docs/schema.sql`](docs/schema.sql) — complete DDL, assembled from the
  migrations. Runs against an empty PostgreSQL 17 to reproduce the schema.

Regenerate both with `npm run docs:erd`.

---

## Design notes

**Money is integer paise.** `priceInPaise = 29900` is ₹299.00 exactly. Floats
cannot represent 0.1, so rupee arithmetic drifts.

**Orders split per seller.** One checkout (`Order`) fans out into one
`SubOrder` per seller. Each seller is a separate person to meet, with their own
pickup code and their own completion state. A flat order model cannot express
"the textbook arrived but the calculator seller never showed up".

**Cart is soft intent; checkout locks.** Used goods are quantity-1, so two
students may hold the same calculator in their carts. Blocking at cart-add
would let anyone freeze inventory for free. Checkout takes `SELECT ... FOR
UPDATE` on the rows inside one transaction, flips them to `RESERVED`, and
aborts wholesale if any item went while the buyer was deciding. Reservations
expire after `RESERVATION_HOURS` and the items return to sale.

**Search uses `<%`, not `%`.** Trigram similarity across a whole title scores
too low to be useful — `similarity('Casio FX-991EX Scientific Calculator',
'calculater')` is 0.21, under the 0.3 default threshold. `word_similarity`
compares the query against the best-matching run of words instead and scores
0.73, so fuzzy search uses the `<%` operator. The same GIN index serves both.

**`searchVector` is trigger-maintained, not `GENERATED`.** Prisma has no
tsvector type, so the schema declares the column as `Unsupported("tsvector")`.
A `GENERATED ALWAYS` column does not match that declaration, so Prisma's diff
would report permanent drift and demand a no-op migration on every
`migrate dev`. Prisma does not model triggers, so this stays invisible to it.

---

## Security

- **Campus gate.** Registration requires both an allowed institute email domain
  *and* a roll number matching the configured pattern. Domain alone proves
  nothing about current enrolment — alumni keep their addresses for life.
- **No privilege escalation at signup.** `role`, `isBanned` and the rating
  fields are `input: false`, so a crafted sign-up body containing
  `"role": "ADMIN"` is silently ignored.
- **One-time codes are stored hashed.** Better Auth defaults to plaintext.
- **Pickup codes are HMAC'd, not hashed.** The keyspace is only a million
  values, so a bare SHA-256 would fall to a lookup table instantly. They are
  compared in constant time.
- **Secrets cannot reach the browser.** `src/lib/env.ts` is marked
  `server-only`, making it a build error to import from a Client Component.
- **IDOR is closed at the query, not after it.** Every mutation scopes by
  owner in the `where` clause — `where: { id, sellerId: session.user.id }` —
  rather than fetching a row and then checking it. A fetch-then-check has a
  window; a scoped query has none.
- **`/admin` 404s for a non-admin**, it does not 403. Telling someone the page
  exists and that they are merely not allowed in is free reconnaissance.
- **Security headers** are set in `next.config.ts`. The CSP needs a
  per-request nonce, so it is built in `src/proxy.ts`: `'strict-dynamic'` with
  a nonce in production, looser in development because Turbopack's HMR client
  needs `eval` and a websocket. A policy strict enough to break the dev server
  teaches you nothing about production.
- **Rate limiting is in the database, not in memory.** Serverless gives every
  instance its own memory, so an in-memory limit is really "limit × instances"
  and a restart clears it. Better Auth guards its own endpoints; `src/lib/
  rate-limit.ts` guards the Server Actions.
- **Uploads are re-encoded, not just validated.** Magic bytes are sniffed, SVG
  is rejected outright, and every image goes through `sharp`, which drops the
  EXIF — including the GPS coordinates a phone writes into a photo taken in a
  hostel room.
- **Admin actions are logged inside the transaction that makes the change.** A
  takedown that commits without its audit row is precisely the case the audit
  log exists to explain.

---

## Deploying the demonstration build

The repository deploys as-is, with nothing to configure and no accounts to
open. `netlify.toml` sets `DEMO_MODE=true`, which swaps the data layer for a
snapshot of the seeded catalogue bundled into the build:

| | Real build | Demonstration build |
|---|---|---|
| Catalogue | PostgreSQL | `src/lib/demo/catalogue.json`, generated by `npm run demo:snapshot` |
| Search | Postgres full-text + trigram | Substring match in memory; same filters, sorts, paging and counts |
| Sign-in | Better Auth, email OTP | Every visitor is the same seeded student |
| Cart and orders | `cartItem`, `order`, `subOrder` tables | One signed cookie per visitor |
| Pickup code | HMAC stored; plaintext mailed once | Shown on the order page, because there is no mailbox |
| Listing, reporting, moderation | Available | Switched off, and the pages say so |

Everything else is the application itself — the same pages, the same Server
Actions, the same per-seller order split and the same pickup-code handshake.
A banner on every page says it is a demonstration.

Two deliberate compromises, both of which the UI states plainly:

- **The pickup code is readable.** The real schema stores only its HMAC, so no
  query could return it; a demo has nowhere to mail it to.
- **The seller dashboard shows both sides of your own orders.** There is only
  one student, so filtering to `sellerId = you` would leave the pickup
  handshake unreachable.

To regenerate the snapshot after changing the seed, run the database and then:

```bash
npm run demo:snapshot
```

---

## Deploying to Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/sramanpati48-hue/Design_Thinking_LAB_PROJECT)

To deploy the real application instead, delete the `DEMO_MODE` line from
`netlify.toml` and set the variables below.

The button clones the repository into your own GitHub account and prompts for
every environment variable, with a description of each. Two accounts are
needed first, both free:

| Service | Why | Free tier |
|---|---|---|
| [Neon](https://neon.tech) | Postgres. The local database runs as an embedded binary on port 55432, which no serverless host can run. | 0.5 GB |
| [Cloudinary](https://cloudinary.com) | Listing photo uploads. The local image adapter writes to `public/uploads`, and a deployed filesystem is read-only. | 25 GB |

Three things to know, in order:

1. **`BETTER_AUTH_URL` is not known until the first deploy finishes.** Put
   anything valid in at first, then set it to the real site URL and redeploy.
   Sign-in will not work until it matches.
2. **Run the migrations and seed once the database exists.** Point
   `DATABASE_URL` at Neon locally and run:

   ```bash
   npx prisma migrate deploy && npm run db:seed
   ```

3. **Set `IMAGE_STORAGE=cloudinary`.** With `local`, an upload throws on the
   first write.

The demo catalogue's photographs are committed under `public/products`, so the
101 seeded listings have imagery on a fresh deploy with nothing uploaded.

The hourly reservation sweep runs as a Netlify scheduled function
(`netlify/functions/expire-reservations.mts`), which calls the same
`/api/cron/expire` endpoint that `vercel.json` schedules on Vercel. Both hosts
are configured; neither interferes with the other.

## Deploying to Vercel

The demonstration build deploys with nothing configured, exactly as it does
on Netlify. `vercel.json` sets `NEXT_PUBLIC_DEMO_MODE=true` as a build
variable, so:

1. Push this repository to GitHub.
2. On [vercel.com/new](https://vercel.com/new), import it.
3. Leave every setting alone — no environment variables, no database.
4. Deploy.

**Why the flag is a `NEXT_PUBLIC_` name.** Vercel's `build.env` and
Netlify's `[build.environment]` apply to the build, not to the running
server. A plain `DEMO_MODE` would therefore be absent at request time, and
the deployed app would fall back to its real data layer: env validation
would demand a `DATABASE_URL`, the route guard would bounce every signed-in
page to `/sign-in`, and the pages that survived would try to reach a
database that is not there. Next substitutes `NEXT_PUBLIC_` variables into
the bundle while building, so the flag is baked in and no runtime variable
is needed. Whether a build is a demonstration is decided when it is built,
so this is the accurate place to decide it.

`DEMO_MODE` still works for local runs, where the process environment is
read directly:

```bash
DEMO_MODE=true npm run build && DEMO_MODE=true npm start
```

To deploy the real application, remove the `build` block from `vercel.json`
and set the variables described below instead.

---

## Deploying the real application to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsramanpati48-hue%2FDesign_Thinking_LAB_PROJECT&env=DATABASE_URL%2CBETTER_AUTH_SECRET%2CBETTER_AUTH_URL%2CCRON_SECRET%2CIMAGE_STORAGE%2CCLOUDINARY_CLOUD_NAME%2CCLOUDINARY_API_KEY%2CCLOUDINARY_API_SECRET%2CEMAIL_PROVIDER%2CEMAIL_FROM%2CRESEND_API_KEY%2CCAMPUS_EMAIL_DOMAINS%2CCAMPUS_ROLL_NUMBER_PATTERN%2CCAMPUS_ROLL_NUMBER_HINT%2CCAMPUS_DEPARTMENTS%2CCAMPUS_PICKUP_AREAS%2CRESERVATION_HOURS&envDescription=Copy%20from%20.env.example%3B%20DATABASE_URL%20must%20be%20a%20Neon%20pooled%20connection%20string&envLink=https%3A%2F%2Fgithub.com%2Fsramanpati48-hue%2FDesign_Thinking_LAB_PROJECT%2Fblob%2Fmain%2F.env.example)

The button clones this repository and prompts for every variable below. It
cannot create the database for you — do that first, or the first build fails
on environment validation.


The app is a standard Next.js 16 project and deploys to Vercel unchanged. Two
things need to be true before it works, and both are easy to miss:

**1. A hosted PostgreSQL.** `npm run db` runs an embedded PostgreSQL for local
development only — it cannot run on a serverless host. Create a database
(Neon's free tier is enough) and set `DATABASE_URL` to its **pooled**
connection string. Then, from your machine, point at it and run:

```bash
DATABASE_URL="<neon-pooled-url>" npx prisma migrate deploy
DATABASE_URL="<neon-pooled-url>" npm run db:seed
```

**2. Cloudinary, for anything uploaded after deployment.** A serverless
filesystem is read-only, so the local disk adapter cannot write there. Set
`IMAGE_STORAGE=cloudinary` and the three `CLOUDINARY_*` variables. Environment
validation fails the build if the mode is set without the credentials, which is
deliberate — the alternative is a deploy that looks fine until the first
student tries to list something.

The **seeded catalogue imagery is committed** to `public/uploads/seed/`, so the
demo renders correctly the moment it deploys, with no Cloudinary account and no
seeding of image files.

### Environment variables

Copy every key from `.env.example`. The ones that must change for production:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon pooled connection string |
| `BETTER_AUTH_URL` | The deployed origin, e.g. `https://campuscart.vercel.app` |
| `BETTER_AUTH_SECRET` | A fresh secret — never reuse the local one |
| `CRON_SECRET` | A fresh secret, guards the expiry sweep |
| `IMAGE_STORAGE` | `cloudinary` |
| `CLOUDINARY_*` | From your Cloudinary dashboard |
| `EMAIL_PROVIDER` | `resend` (it logs to the console in development) |
| `RESEND_API_KEY` | From Resend, for OTP delivery |
| `CAMPUS_EMAIL_DOMAINS` | Your institute's real domain(s) |
| `CAMPUS_ROLL_NUMBER_PATTERN` | Your institute's real roll-number format |

The last two still hold placeholders. Sign-up will reject real students until
they are set.

### Expiry sweep

Reservations expire after 48 hours and a sweep releases them. In production,
schedule `GET /api/cron/expire` with the `CRON_SECRET` as a bearer token —
on Vercel, a `vercel.json` cron entry. Without it, expired reservations are
only released lazily when someone next reads the listing.

## Running it in production mode

`npm run prod` builds and serves on **:3001**, so it sits beside `npm run dev`
on :3000 (`npm run prod:start` skips the rebuild). This is worth doing before a
demo, because two things only switch on outside dev:

- **The strict CSP.** Dev needs `'unsafe-eval'` and `ws:` for hot reload.
  Production drops both and runs `'strict-dynamic'` with a per-request nonce.
  A script that forgets the nonce works fine in dev and is silently blocked in
  production, so the production server is the only place that check is real.
- **Route guards and minification**, over real built output.

`CRON_SECRET` is generated into `.env.local` on first run and guards the expiry
sweep endpoint; rotate it in your host's environment rather than copying the
local value.

## Third-party components

`src/components/reactdrops/` holds **Depth Field**, the 3D cloud of listing
photographs in the hero, vendored from [reactdrops.dev](https://reactdrops.dev)
under the ReactDrops Component License 1.0 (the full licence text is kept at the top of `depth-field.tsx`).
That licence permits use inside an end product, personal or commercial; it does
not permit redistributing the component itself as a reusable asset.

It was read before it was used, not merely installed. The source contains no
`fetch`, `XMLHttpRequest`, `eval`, `new Function`, `innerHTML`, dynamic
`import()`, storage or cookie access, and no external URLs of any kind — it is
`requestAnimationFrame`, `IntersectionObserver` and CSS 3D transforms, with
zero npm dependencies, so it pulls in no 3D library and adds nothing to
`package.json`. It pauses itself when scrolled out of view and composes a
static field under `prefers-reduced-motion`.

Depth Field uses no canvas at all, only CSS 3D transforms, and adds **zero**
npm dependencies.

`src/components/reactbits/` holds three more — **ClickSpark** (a marigold
spark wherever you click), **CountUp** (the hero's live figures) and
**Magnet** (the pull on the "list something" link) — from
[reactbits.dev](https://reactbits.dev) under MIT + Commons Clause, which
permits commercial use in a product but not reselling the components
themselves. These were read before use on the same terms as above: zero
`fetch`, `eval`, storage, cookies or external URLs across all three, and all
three check `prefers-reduced-motion` themselves. **None adds an npm
dependency** — CountUp imports `animate`, `cubicBezier` and `useInView`, which
the project's Motion 15 already provides.

Two React Bits components were rejected rather than installed: **SplitText**
needs `gsap` and `@gsap/react`, two dependencies for text this project can
already stagger with Motion, and **GlareHover** duplicates the glare the
listing cards already have.

`Magnet.tsx` carries one behavioural fix, marked in the file: upstream
assigns `settingsRef.current` during render, which React 19 rejects, since a
render can be discarded or run twice under StrictMode. It is moved into its
own effect.

Local changes, all documented inline: a `"use client"` directive on each (the
registry ships them without one), a `no-img-element` exception — Depth Field
measures `naturalWidth` off its own `<img>` elements to size the planes, so
`next/image` would have it measuring a placeholder — and one
`exhaustive-deps` suppression left so the file still diffs cleanly against
upstream.

## Verification

Four scripted tests, each exercising the real application code rather than a
reimplementation of it. They restore the demo data when they finish.

| Command | What it proves |
|---|---|
| `npm run test:race` | Two concurrent checkouts for one calculator: exactly one wins, the loser is told by name, no half-written order survives |
| `npm run test:upload` | A PHP file renamed `.png` is refused; a GPS-tagged JPEG comes back as WebP with no EXIF, no camera make and no coordinates |
| `npm run test:expiry` | A reservation near its deadline warns both parties exactly once however often the sweep runs; past its deadline it expires and the item returns to sale |
| `npm run test:ratelimit` | Twelve simultaneous requests against a limit of six let exactly six through — the case a read-then-write limiter fails |

Accessibility is checked with axe: `npm run audit:a11y` serves axe-core from
the dev server and prints a console snippet; `npm run audit:a11y -- --clean`
removes it. All pages are clean in light and dark, at 375px and desktop.

### Viva walkthrough

A ten-minute path through everything that matters, with two browser profiles
so both sides of a trade are visible at once.

1. **Sign up** with a `gmail.com` address — refused. Sign up with
   `you@students.example.edu.in` and a roll number that does not match the
   pattern — also refused. Both checks run server-side in a Better Auth
   database hook, the one place every registration path passes through.
2. **Verify** with the one-time code printed to the terminal.
3. **Search** `calculater` and watch the trigram index find *Calculator*.
   Filter by condition and price; the facet counts come from the same query.
4. **Sell** something. Attach a photo with GPS data in it, then look at the
   stored file in `public/uploads` — it is a WebP with no EXIF at all.
5. **Add to cart from two accounts at once**, then check out in both. One
   succeeds; the other is told which item went, and nothing is half-written.
   `npm run test:race` is the same thing, scripted.
6. **Complete the pickup**: the buyer reads the six-digit code, the seller
   types it into the dashboard. The sub-order goes COMPLETED and the product
   goes SOLD with its `soldAt` set — the database `CHECK` makes those two move
   together or neither.
7. **Report a listing** as the buyer; **moderate it** as `asha.rao`, who is
   the seeded admin. The listing comes down, every open report on it closes,
   the seller is notified, and `/admin/audit` records who did it.
8. **Hit `/admin` as a student** — 404.

---

## Deployment

Not yet deployed. What a deployment needs:

- **Neon** for PostgreSQL. `prisma migrate deploy` applies the migrations;
  `pg_trgm` is available on the free tier.
- **Vercel** for the application. `vercel.json` already declares the hourly
  cron that sweeps expired reservations.
- **Environment.** Everything in `.env.example`. `CRON_SECRET` is required in
  production — `src/lib/env.ts` refuses to boot without it — and
  `CAMPUS_EMAIL_DOMAINS` and `CAMPUS_ROLL_NUMBER_PATTERN` must be set to the
  real institute's values, which are placeholders here.
- **Email.** Set `EMAIL_PROVIDER=resend` and `RESEND_API_KEY`. In development
  the one-time codes print to the terminal instead.
- **Images.** Set `IMAGE_STORAGE=cloudinary` and the three `CLOUDINARY_*`
  variables, so uploads are served from a CDN origin rather than the app's.
