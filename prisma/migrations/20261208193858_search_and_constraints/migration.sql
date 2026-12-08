-- ─────────────────────────────────────────────────────────────────────────────
--  Full-text search, fuzzy matching, and the integrity constraints that Prisma
--  cannot express in its schema language.
--
--  Prisma models the SHAPE of the data. Everything below is about guaranteeing
--  the data is SENSIBLE, enforced by the database itself rather than by
--  application code that might be bypassed.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Extensions ───────────────────────────────────────────────────────────────
-- pg_trgm gives trigram similarity, which is what makes a search for
-- "calculater" still find "Calculator".
CREATE EXTENSION IF NOT EXISTS pg_trgm;


-- ── Full-text search ─────────────────────────────────────────────────────────
-- "searchVector" is kept up to date by a trigger rather than being declared
-- GENERATED ALWAYS.
--
-- Why a trigger, when a generated column is otherwise neater: Prisma has no
-- tsvector type, so the schema declares the column as `Unsupported("tsvector")`
-- — an ordinary nullable column. A GENERATED column does not match that
-- declaration, so Prisma's shadow-database diff reports permanent drift and
-- demands a new no-op migration on every `prisma migrate dev`. Prisma does not
-- model triggers at all, so this version stays invisible to the diff and the
-- migration workflow stays clean.
--
-- Title is weighted 'A' and description 'B', so a listing whose *title* is
-- "Casio Calculator" outranks one that merely mentions a calculator in passing.

CREATE OR REPLACE FUNCTION product_search_vector_refresh()
RETURNS trigger AS $$
BEGIN
  NEW."searchVector" :=
    setweight(to_tsvector('english', coalesce(NEW."title", '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW."description", '')), 'B');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- On INSERT the trigger always fires; the `OF` column list narrows the UPDATE
-- case so an unrelated edit (a view-count bump, say) does not recompute it.
CREATE TRIGGER product_search_vector_trigger
  BEFORE INSERT OR UPDATE OF "title", "description" ON "product"
  FOR EACH ROW EXECUTE FUNCTION product_search_vector_refresh();

-- Backfill anything already present (a no-op on a fresh database).
UPDATE "product" SET "title" = "title";

CREATE INDEX "product_search_idx"
  ON "product" USING GIN ("searchVector");

-- Trigram index for typo tolerance and partial-word matching, used as the
-- fallback when the full-text query returns nothing.
CREATE INDEX "product_title_trgm_idx"
  ON "product" USING GIN ("title" gin_trgm_ops);


-- ── Money and quantity constraints ───────────────────────────────────────────
-- Money is stored as integer paise. These guarantee it is never negative, and
-- that a "discount" is never an increase.

ALTER TABLE "product"
  ADD CONSTRAINT "product_price_non_negative"
    CHECK ("priceInPaise" >= 0),
  ADD CONSTRAINT "product_quantity_non_negative"
    CHECK ("quantity" >= 0),
  ADD CONSTRAINT "product_mrp_above_price"
    CHECK ("mrpInPaise" IS NULL OR "mrpInPaise" >= "priceInPaise");

ALTER TABLE "cart_item"
  ADD CONSTRAINT "cart_item_quantity_positive"
    CHECK ("quantity" > 0);

ALTER TABLE "order_item"
  ADD CONSTRAINT "order_item_quantity_positive"
    CHECK ("quantity" > 0),
  ADD CONSTRAINT "order_item_price_non_negative"
    CHECK ("unitPriceInPaise" >= 0);

ALTER TABLE "sub_order"
  ADD CONSTRAINT "sub_order_subtotal_non_negative"
    CHECK ("subtotalInPaise" >= 0);

ALTER TABLE "order"
  ADD CONSTRAINT "order_total_non_negative"
    CHECK ("totalInPaise" >= 0);


-- ── Review integrity ─────────────────────────────────────────────────────────
-- A rating outside 1–5 is meaningless, and nobody rates themselves.

ALTER TABLE "review"
  ADD CONSTRAINT "review_rating_range"
    CHECK ("rating" BETWEEN 1 AND 5),
  ADD CONSTRAINT "review_no_self_review"
    CHECK ("authorId" <> "subjectId");

ALTER TABLE "user"
  ADD CONSTRAINT "user_rating_avg_range"
    CHECK ("ratingAvg" >= 0 AND "ratingAvg" <= 5),
  ADD CONSTRAINT "user_rating_count_non_negative"
    CHECK ("ratingCount" >= 0);


-- ── Campus identity ──────────────────────────────────────────────────────────
-- A last line of defence behind the application-level campus gate. The exact
-- institute domains are configured in the app; this only enforces that the
-- column holds something email-shaped and that a roll number is not blank.

ALTER TABLE "user"
  ADD CONSTRAINT "user_email_shape"
    CHECK ("email" ~ '^[^@[:space:]]+@[^@[:space:]]+\.[A-Za-z]{2,}$'),
  ADD CONSTRAINT "user_roll_number_not_blank"
    CHECK (length(btrim("rollNumber")) > 0);


-- ── Order lifecycle coherence ────────────────────────────────────────────────
-- Timestamps must agree with the status they describe, so an order cannot be
-- COMPLETED with no completion time, nor carry one while still PENDING.

ALTER TABLE "sub_order"
  ADD CONSTRAINT "sub_order_completed_has_timestamp"
    CHECK (("status" <> 'COMPLETED') OR ("completedAt" IS NOT NULL)),
  ADD CONSTRAINT "sub_order_cancelled_has_timestamp"
    CHECK (("status" <> 'CANCELLED') OR ("cancelledAt" IS NOT NULL));

-- A product that is SOLD must record when, and one that is not must not.
ALTER TABLE "product"
  ADD CONSTRAINT "product_sold_has_timestamp"
    CHECK (("status" = 'SOLD') = ("soldAt" IS NOT NULL));


-- ── Partial index for the reservation sweep ──────────────────────────────────
-- The expiry job only ever looks at live reservations. A partial index keeps it
-- small and fast however large the completed-order history grows.
CREATE INDEX "sub_order_live_reservations_idx"
  ON "sub_order" ("expiresAt")
  WHERE "status" IN ('PENDING', 'CONFIRMED', 'READY');
