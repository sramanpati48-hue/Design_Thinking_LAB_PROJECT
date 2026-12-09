# CampusCart — Entity Relationship Diagram

> Generated from the live database by `npm run docs:erd`.
> Do not edit by hand — change the Prisma schema or a migration and regenerate.

17 tables · 7 enumerated types · 21 foreign keys · 17 check constraints

## Diagram

```mermaid
erDiagram
    USER ||--o{ ACCOUNT : "userId"
    USER |o--o{ AUDIT_LOG : "actorId"
    PRODUCT ||--o{ CART_ITEM : "productId"
    USER ||--o{ CART_ITEM : "userId"
    CATEGORY |o--o{ CATEGORY : "parentId"
    USER ||--o{ NOTIFICATION : "userId"
    USER ||--o{ ORDER : "buyerId"
    PRODUCT ||--o{ ORDER_ITEM : "productId"
    SUB_ORDER ||--o{ ORDER_ITEM : "subOrderId"
    CATEGORY ||--o{ PRODUCT : "categoryId"
    USER ||--o{ PRODUCT : "sellerId"
    PRODUCT ||--o{ PRODUCT_IMAGE : "productId"
    PRODUCT ||--o{ REPORT : "productId"
    USER ||--o{ REPORT : "reporterId"
    USER |o--o{ REPORT : "resolvedById"
    USER ||--o{ REVIEW : "authorId"
    SUB_ORDER ||--o{ REVIEW : "subOrderId"
    USER ||--o{ REVIEW : "subjectId"
    USER ||--o{ SESSION : "userId"
    ORDER ||--o{ SUB_ORDER : "orderId"
    USER ||--o{ SUB_ORDER : "sellerId"

    ACCOUNT {
        text id PK
        text accountId
        text providerId
        text accessToken "nullable"
        text refreshToken "nullable"
        text idToken "nullable"
        timestamp accessTokenExpiresAt "nullable"
        timestamp refreshTokenExpiresAt "nullable"
        text scope "nullable"
        text password "nullable"
        timestamp createdAt
        timestamp updatedAt
        text userId FK
    }
    ACTION_RATE_LIMIT {
        text key PK
        int count
        timestamp windowStart
    }
    AUDIT_LOG {
        text id PK
        text action
        text entity
        text entityId
        jsonb meta "nullable"
        timestamp createdAt
        text actorId FK "nullable"
    }
    CART_ITEM {
        text id PK
        int quantity
        timestamp createdAt
        text userId FK
        text productId FK
    }
    CATEGORY {
        text id PK
        text name
        text slug
        text icon "nullable"
        int position
        text parentId FK "nullable"
    }
    NOTIFICATION {
        text id PK
        NotificationType type
        text title
        text body
        text href "nullable"
        timestamp readAt "nullable"
        timestamp createdAt
        text userId FK
    }
    ORDER {
        text id PK
        text reference
        int totalInPaise
        text note "nullable"
        timestamp placedAt
        text buyerId FK
    }
    ORDER_ITEM {
        text id PK
        int quantity
        int unitPriceInPaise
        text titleSnapshot
        text subOrderId FK
        text productId FK
    }
    PRODUCT {
        text id PK
        text slug
        text title
        text description
        int priceInPaise
        int mrpInPaise "nullable"
        Condition condition
        ProductStatus status
        int quantity
        text pickupArea "nullable"
        int viewCount
        timestamp createdAt
        timestamp updatedAt
        timestamp soldAt "nullable"
        text sellerId FK
        text categoryId FK
        tsvector searchVector "nullable"
    }
    PRODUCT_IMAGE {
        text id PK
        text url
        text storageKey
        int width
        int height
        text blurDataUrl "nullable"
        int position
        text productId FK
    }
    RATE_LIMIT {
        text id PK
        text key
        int count
        bigint lastRequest
    }
    REPORT {
        text id PK
        ReportReason reason
        text detail "nullable"
        ReportStatus status
        timestamp createdAt
        timestamp resolvedAt "nullable"
        text reporterId FK
        text productId FK
        text resolvedById FK "nullable"
    }
    REVIEW {
        text id PK
        int rating
        text comment "nullable"
        timestamp createdAt
        text subOrderId FK
        text authorId FK
        text subjectId FK
    }
    SESSION {
        text id PK
        text token
        timestamp expiresAt
        text ipAddress "nullable"
        text userAgent "nullable"
        timestamp createdAt
        timestamp updatedAt
        text userId FK
    }
    SUB_ORDER {
        text id PK
        SubOrderStatus status
        int subtotalInPaise
        text pickupCodeHash
        text pickupArea "nullable"
        timestamp meetAt "nullable"
        timestamp expiresAt
        timestamp confirmedAt "nullable"
        timestamp completedAt "nullable"
        timestamp cancelledAt "nullable"
        text cancelledBy "nullable"
        text cancelReason "nullable"
        text orderId FK
        text sellerId FK
        timestamp expiryNoticeAt "nullable"
    }
    USER {
        text id PK
        text name
        text email
        bool emailVerified
        text image "nullable"
        timestamp createdAt
        timestamp updatedAt
        text rollNumber
        text department
        text hostel "nullable"
        text phone "nullable"
        text upiId "nullable"
        text bio "nullable"
        UserRole role
        bool isBanned
        timestamp bannedAt "nullable"
        text banReason "nullable"
        float ratingAvg
        int ratingCount
    }
    VERIFICATION {
        text id PK
        text identifier
        text value
        timestamp expiresAt
        timestamp createdAt "nullable"
        timestamp updatedAt "nullable"
    }
```

**Reading the cardinality markers.** The symbol nearest an entity describes that
entity's side. `||` means exactly one, `|o` zero or one, `o{` zero or more.
So `USER ||--o{ PRODUCT` reads: every product has exactly one seller, and a
user may have any number of products.

## Enumerated types

| Type | Values |
|---|---|
| `Condition` | `NEW` · `LIKE_NEW` · `GOOD` · `FAIR` · `POOR` |
| `NotificationType` | `ORDER_PLACED` · `ORDER_CONFIRMED` · `PICKUP_READY` · `ORDER_COMPLETED` · `ORDER_CANCELLED` · `RESERVATION_EXPIRING` · `RESERVATION_EXPIRED` · `ITEM_SOLD` · `NEW_REVIEW` · `LISTING_REMOVED` |
| `ProductStatus` | `DRAFT` · `ACTIVE` · `RESERVED` · `SOLD` · `REMOVED` |
| `ReportReason` | `PROHIBITED_ITEM` · `MISLEADING` · `SPAM` · `OFFENSIVE` · `SCAM` · `OTHER` |
| `ReportStatus` | `OPEN` · `ACTIONED` · `DISMISSED` |
| `SubOrderStatus` | `PENDING` · `CONFIRMED` · `READY` · `COMPLETED` · `CANCELLED` · `EXPIRED` |
| `UserRole` | `STUDENT` · `ADMIN` |

## Foreign keys and delete behaviour

The delete rule matters here. `CASCADE` is right for data that is meaningless
without its parent, such as a user's cart. `RESTRICT` protects history: a
product that appears in a completed order can never be hard-deleted, which is
why withdrawing a listing sets `status = 'REMOVED'` instead.

| Column | References | Optional? | On delete |
|---|---|---|---|
| `account.userId` | `user` | required | `ON DELETE CASCADE` |
| `audit_log.actorId` | `user` | optional | `ON DELETE SET NULL` |
| `cart_item.productId` | `product` | required | `ON DELETE CASCADE` |
| `cart_item.userId` | `user` | required | `ON DELETE CASCADE` |
| `category.parentId` | `category` | optional | `ON DELETE SET NULL` |
| `notification.userId` | `user` | required | `ON DELETE CASCADE` |
| `order.buyerId` | `user` | required | `ON DELETE CASCADE` |
| `order_item.productId` | `product` | required | `ON DELETE RESTRICT` |
| `order_item.subOrderId` | `sub_order` | required | `ON DELETE CASCADE` |
| `product.categoryId` | `category` | required | `ON DELETE RESTRICT` |
| `product.sellerId` | `user` | required | `ON DELETE CASCADE` |
| `product_image.productId` | `product` | required | `ON DELETE CASCADE` |
| `report.productId` | `product` | required | `ON DELETE CASCADE` |
| `report.reporterId` | `user` | required | `ON DELETE CASCADE` |
| `report.resolvedById` | `user` | optional | `ON DELETE SET NULL` |
| `review.authorId` | `user` | required | `ON DELETE CASCADE` |
| `review.subOrderId` | `sub_order` | required | `ON DELETE CASCADE` |
| `review.subjectId` | `user` | required | `ON DELETE CASCADE` |
| `session.userId` | `user` | required | `ON DELETE CASCADE` |
| `sub_order.orderId` | `order` | required | `ON DELETE CASCADE` |
| `sub_order.sellerId` | `user` | required | `ON DELETE CASCADE` |

## Check constraints

These are enforced by PostgreSQL itself, so they hold even if application code
is bypassed — a direct `psql` session, a buggy migration, or a second client.

| Table | Constraint | Definition |
|---|---|---|
| `cart_item` | `cart_item_quantity_positive` | `CHECK ((quantity > 0))` |
| `order` | `order_total_non_negative` | `CHECK (("totalInPaise" >= 0))` |
| `order_item` | `order_item_price_non_negative` | `CHECK (("unitPriceInPaise" >= 0))` |
| `order_item` | `order_item_quantity_positive` | `CHECK ((quantity > 0))` |
| `product` | `product_mrp_above_price` | `CHECK ((("mrpInPaise" IS NULL) OR ("mrpInPaise" >= "priceInPaise")))` |
| `product` | `product_price_non_negative` | `CHECK (("priceInPaise" >= 0))` |
| `product` | `product_quantity_non_negative` | `CHECK ((quantity >= 0))` |
| `product` | `product_sold_has_timestamp` | `CHECK (((status = 'SOLD'::"ProductStatus") = ("soldAt" IS NOT NULL)))` |
| `review` | `review_no_self_review` | `CHECK (("authorId" <> "subjectId"))` |
| `review` | `review_rating_range` | `CHECK (((rating >= 1) AND (rating <= 5)))` |
| `sub_order` | `sub_order_cancelled_has_timestamp` | `CHECK (((status <> 'CANCELLED'::"SubOrderStatus") OR ("cancelledAt" IS NOT NULL)))` |
| `sub_order` | `sub_order_completed_has_timestamp` | `CHECK (((status <> 'COMPLETED'::"SubOrderStatus") OR ("completedAt" IS NOT NULL)))` |
| `sub_order` | `sub_order_subtotal_non_negative` | `CHECK (("subtotalInPaise" >= 0))` |
| `user` | `user_email_shape` | `CHECK ((email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[A-Za-z]{2,}$'::text))` |
| `user` | `user_rating_avg_range` | `CHECK ((("ratingAvg" >= (0)::double precision) AND ("ratingAvg" <= (5)::double precision)))` |
| `user` | `user_rating_count_non_negative` | `CHECK (("ratingCount" >= 0))` |
| `user` | `user_roll_number_not_blank` | `CHECK ((length(btrim("rollNumber")) > 0))` |

## Search and specialised indexes

| Table | Index | Definition |
|---|---|---|
| `product` | `product_search_idx` | `CREATE INDEX product_search_idx ON public.product USING gin ("searchVector")` |
| `product` | `product_title_trgm_idx` | `CREATE INDEX product_title_trgm_idx ON public.product USING gin (title gin_trgm_ops)` |
| `sub_order` | `sub_order_live_reservations_idx` | `CREATE INDEX sub_order_live_reservations_idx ON public.sub_order USING btree ("expiresAt") WHERE (status = ANY (ARRAY['PENDING'::"SubOrderStatus", 'CONFIRMED'::"SubOrderStatus", 'READY'::"SubOrderStatus"]))` |

## Triggers

| Table | Trigger | Fires |
|---|---|---|
| `product` | `product_search_vector_trigger` | BEFORE INSERT OR UPDATE |
