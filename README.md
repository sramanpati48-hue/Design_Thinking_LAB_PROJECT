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
- Security headers are set in `next.config.ts`; CSP needs a per-request nonce
  and is handled separately.
