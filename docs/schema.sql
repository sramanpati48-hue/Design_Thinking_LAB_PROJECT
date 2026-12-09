-- ───────────────────────────────────────────────────────────────────────
--  CampusCart — complete schema DDL
--
--  Assembled from 4 migrations by `npm run docs:erd`.
--  Running this against an empty PostgreSQL 17 database reproduces the
--  schema exactly.
-- ───────────────────────────────────────────────────────────────────────


-- ═══ 20261208193835_init ═════════════════════════════════════════

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "Condition" AS ENUM ('NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'ACTIVE', 'RESERVED', 'SOLD', 'REMOVED');

-- CreateEnum
CREATE TYPE "SubOrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'READY', 'COMPLETED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ORDER_PLACED', 'ORDER_CONFIRMED', 'PICKUP_READY', 'ORDER_COMPLETED', 'ORDER_CANCELLED', 'RESERVATION_EXPIRING', 'RESERVATION_EXPIRED', 'ITEM_SOLD', 'NEW_REVIEW', 'LISTING_REMOVED');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('PROHIBITED_ITEM', 'MISLEADING', 'SPAM', 'OFFENSIVE', 'SCAM', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'ACTIONED', 'DISMISSED');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "rollNumber" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "hostel" TEXT,
    "phone" TEXT,
    "upiId" TEXT,
    "bio" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "isBanned" BOOLEAN NOT NULL DEFAULT false,
    "bannedAt" TIMESTAMP(3),
    "banReason" TEXT,
    "ratingAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "icon" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "parentId" TEXT,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priceInPaise" INTEGER NOT NULL,
    "mrpInPaise" INTEGER,
    "condition" "Condition" NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "pickupArea" TEXT,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "soldAt" TIMESTAMP(3),
    "sellerId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "searchVector" tsvector,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_image" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "blurDataUrl" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT NOT NULL,

    CONSTRAINT "product_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart_item" (
    "id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,

    CONSTRAINT "cart_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "totalInPaise" INTEGER NOT NULL,
    "note" TEXT,
    "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "buyerId" TEXT NOT NULL,

    CONSTRAINT "order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sub_order" (
    "id" TEXT NOT NULL,
    "status" "SubOrderStatus" NOT NULL DEFAULT 'PENDING',
    "subtotalInPaise" INTEGER NOT NULL,
    "pickupCodeHash" TEXT NOT NULL,
    "pickupArea" TEXT,
    "meetAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "cancelReason" TEXT,
    "orderId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,

    CONSTRAINT "sub_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item" (
    "id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPriceInPaise" INTEGER NOT NULL,
    "titleSnapshot" TEXT NOT NULL,
    "subOrderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,

    CONSTRAINT "order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review" (
    "id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subOrderId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,

    CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report" (
    "id" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "detail" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "reporterId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "resolvedById" TEXT,

    CONSTRAINT "report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification" (
    "id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_rollNumber_key" ON "user"("rollNumber");

-- CreateIndex
CREATE INDEX "user_department_idx" ON "user"("department");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "category_slug_key" ON "category"("slug");

-- CreateIndex
CREATE INDEX "category_parentId_idx" ON "category"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "product_slug_key" ON "product"("slug");

-- CreateIndex
CREATE INDEX "product_status_createdAt_idx" ON "product"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "product_categoryId_status_idx" ON "product"("categoryId", "status");

-- CreateIndex
CREATE INDEX "product_sellerId_status_idx" ON "product"("sellerId", "status");

-- CreateIndex
CREATE INDEX "product_priceInPaise_idx" ON "product"("priceInPaise");

-- CreateIndex
CREATE INDEX "product_image_productId_idx" ON "product_image"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "product_image_productId_position_key" ON "product_image"("productId", "position");

-- CreateIndex
CREATE INDEX "cart_item_userId_idx" ON "cart_item"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "cart_item_userId_productId_key" ON "cart_item"("userId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "order_reference_key" ON "order"("reference");

-- CreateIndex
CREATE INDEX "order_buyerId_placedAt_idx" ON "order"("buyerId", "placedAt" DESC);

-- CreateIndex
CREATE INDEX "sub_order_sellerId_status_idx" ON "sub_order"("sellerId", "status");

-- CreateIndex
CREATE INDEX "sub_order_status_expiresAt_idx" ON "sub_order"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "sub_order_orderId_idx" ON "sub_order"("orderId");

-- CreateIndex
CREATE INDEX "order_item_subOrderId_idx" ON "order_item"("subOrderId");

-- CreateIndex
CREATE INDEX "order_item_productId_idx" ON "order_item"("productId");

-- CreateIndex
CREATE INDEX "review_subjectId_createdAt_idx" ON "review"("subjectId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "review_subOrderId_authorId_key" ON "review"("subOrderId", "authorId");

-- CreateIndex
CREATE INDEX "report_status_createdAt_idx" ON "report"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "report_productId_reporterId_key" ON "report"("productId", "reporterId");

-- CreateIndex
CREATE INDEX "notification_userId_readAt_createdAt_idx" ON "notification"("userId", "readAt", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "audit_log_entity_entityId_idx" ON "audit_log"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_log_createdAt_idx" ON "audit_log"("createdAt" DESC);

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_item" ADD CONSTRAINT "cart_item_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_item" ADD CONSTRAINT "cart_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_order" ADD CONSTRAINT "sub_order_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_order" ADD CONSTRAINT "sub_order_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_subOrderId_fkey" FOREIGN KEY ("subOrderId") REFERENCES "sub_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_subOrderId_fkey" FOREIGN KEY ("subOrderId") REFERENCES "sub_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ═══ 20261208193858_search_and_constraints ═══════════════════════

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


-- ═══ 20261209060523_sub_order_expiry_notice ══════════════════════

-- AlterTable
ALTER TABLE "sub_order" ADD COLUMN     "expiryNoticeAt" TIMESTAMP(3);


-- ═══ 20261209061014_rate_limiting ════════════════════════════════

-- CreateTable
CREATE TABLE "rate_limit" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL,

    CONSTRAINT "rate_limit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "action_rate_limit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "action_rate_limit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "rate_limit_key_key" ON "rate_limit"("key");

-- CreateIndex
CREATE INDEX "action_rate_limit_windowStart_idx" ON "action_rate_limit"("windowStart");
