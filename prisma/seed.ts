/**
 * Development seed.
 *
 * Builds a campus that looks lived-in: real-sounding listings at plausible
 * Indian second-hand prices, sellers spread across departments, and orders
 * sitting in every state of the lifecycle so the UI can be judged against
 * real data rather than three rows of "Test Product 1".
 *
 *     npm run db:seed
 *
 * Destructive: it clears the tables it owns first. Refuses to run against
 * NODE_ENV=production.
 */
import { config } from "dotenv";

config({ path: [".env.local", ".env"] });

import { hashPassword } from "better-auth/crypto";

import type { ReportReason } from "../src/generated/prisma/enums";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { placeholderSvg } from "../src/lib/placeholder";

if (process.env.NODE_ENV === "production") {
  throw new Error("Refusing to seed a production database.");
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

const SEED_PASSWORD = "campuscart-demo-99";
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "seed");

// ── Deterministic randomness ────────────────────────────────────────────────
// A fixed seed means re-running produces the same campus, so screenshots and
// the ER diagram stay consistent between runs.
let rngState = 20261208;
function rand(): number {
  rngState = (rngState * 1664525 + 1013904223) % 4294967296;
  return rngState / 4294967296;
}
function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)]!;
}
function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

// ── Placeholder imagery ─────────────────────────────────────────────────────
// Generated locally so the seeded catalogue renders with no network. Real
// listings get real photos through the upload pipeline. The tile itself is
// defined in src/lib/placeholder.ts, shared so that regenerating the demo
// imagery and seeding from scratch cannot drift apart.

function writePlaceholder(
  slug: string,
  title: string,
  index: number,
  topCategorySlug: string,
): string {
  const file = `${slug}-${index}.svg`;
  fs.writeFileSync(
    path.join(UPLOAD_DIR, file),
    placeholderSvg(title, `seed/${file}`, topCategorySlug),
  );
  return `/uploads/seed/${file}`;
}

/** Child category slug -> its top-level parent, which owns the accent colour. */
export function topLevelOf(childSlug: string): string {
  for (const parent of CATEGORIES) {
    if (parent.slug === childSlug) return parent.slug;
    if (parent.children.some(([, slug]) => slug === childSlug)) return parent.slug;
  }
  return childSlug;
}

// ── Catalogue ───────────────────────────────────────────────────────────────

const CATEGORIES = [
  {
    name: "Textbooks", slug: "textbooks", icon: "book-open",
    children: [
      ["Engineering", "engineering-textbooks"],
      ["Management", "management-textbooks"],
      ["Competitive Exams", "competitive-exams"],
    ],
  },
  {
    name: "Calculators & Instruments", slug: "calculators-instruments", icon: "calculator",
    children: [
      ["Scientific Calculators", "scientific-calculators"],
      ["Drawing Instruments", "drawing-instruments"],
    ],
  },
  {
    name: "Electronics", slug: "electronics", icon: "cpu",
    children: [
      ["Laptop Accessories", "laptop-accessories"],
      ["Audio", "audio"],
      ["Components & Kits", "components-kits"],
    ],
  },
  {
    name: "Lab Equipment", slug: "lab-equipment", icon: "flask-conical",
    children: [
      ["Lab Coats & Safety", "lab-coats-safety"],
      ["Apparatus", "apparatus"],
    ],
  },
  { name: "Stationery", slug: "stationery", icon: "pencil", children: [] },
  { name: "Hostel Essentials", slug: "hostel-essentials", icon: "lamp", children: [] },
  { name: "Bags & Luggage", slug: "bags-luggage", icon: "backpack", children: [] },
  { name: "Sports & Fitness", slug: "sports-fitness", icon: "dumbbell", children: [] },
] as const;

type Condition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR" | "POOR";

/** [title, categorySlug, rupees, mrpRupees | null, condition, description] */
const PRODUCTS: ReadonlyArray<
  readonly [string, string, number, number | null, Condition, string]
> = [
  ["Higher Engineering Mathematics — B.S. Grewal, 44th Ed", "engineering-textbooks", 420, 925, "GOOD", "Covers the full first-year maths syllabus. Some pencil underlining in the calculus chapters, nothing in ink. Spine intact, no loose pages."],
  ["Engineering Mechanics — S.S. Bhavikatti", "engineering-textbooks", 260, 550, "GOOD", "Used for one semester. Cover has a small crease at the corner, pages are clean."],
  ["Introduction to Algorithms — CLRS, 3rd Ed", "engineering-textbooks", 1250, 2400, "LIKE_NEW", "Barely opened — I switched to watching lectures instead. No markings anywhere."],
  ["Operating System Concepts — Silberschatz", "engineering-textbooks", 680, 1150, "GOOD", "The dinosaur book. Highlighting in the scheduling and deadlock chapters, which honestly helps."],
  ["Database System Concepts — Korth, 7th Ed", "engineering-textbooks", 720, 1299, "LIKE_NEW", "Bought new last semester, used for DBMS. Kept in a cover the whole time."],
  ["Computer Networks — Tanenbaum, 5th Ed", "engineering-textbooks", 540, 975, "GOOD", "Standard networks text. A few dog-eared pages in the TCP section."],
  ["Signals and Systems — Oppenheim", "engineering-textbooks", 590, 1100, "GOOD", "ECE core subject. Clean except for name written on the first page."],
  ["Microelectronic Circuits — Sedra Smith", "engineering-textbooks", 850, 1595, "GOOD", "Heavy book, served me well. Minor wear on the edges."],
  ["Strength of Materials — R.K. Bansal", "engineering-textbooks", 310, 625, "FAIR", "Works fine but the spine is cracked and the first two pages are loose. Priced accordingly."],
  ["Fluid Mechanics and Hydraulic Machines — R.K. Bansal", "engineering-textbooks", 350, 700, "GOOD", "Mechanical third sem. Clean copy."],
  ["Theory of Machines — R.S. Khurmi", "engineering-textbooks", 395, 775, "GOOD", "No markings. Used for one semester only."],
  ["Surveying Vol. 1 — B.C. Punmia", "engineering-textbooks", 330, 650, "GOOD", "Civil second year. Good condition, kept wrapped."],
  ["Let Us C — Yashavant Kanetkar, 18th Ed", "engineering-textbooks", 180, 425, "GOOD", "First-year C programming. Some notes in the pointers chapter."],
  ["Data Structures Using C — Reema Thareja", "engineering-textbooks", 240, 499, "LIKE_NEW", "Practically new, I only read the first three chapters."],
  ["Principles of Management — Koontz", "management-textbooks", 450, 850, "GOOD", "MBA first sem. Clean, no highlighting."],
  ["Financial Management — Prasanna Chandra", "management-textbooks", 620, 1150, "GOOD", "Good condition. Small coffee ring on the back cover, pages unaffected."],
  ["Marketing Management — Kotler, 15th Ed", "management-textbooks", 780, 1450, "LIKE_NEW", "Bought for an elective I later dropped. Unmarked."],
  ["Organizational Behaviour — Stephen Robbins", "management-textbooks", 540, 999, "GOOD", "Readable, light highlighting in two chapters."],
  ["GATE CSE Previous Years Solved Papers — Made Easy", "competitive-exams", 390, 720, "GOOD", "Worked through about half. Solutions written in pencil, erasable."],
  ["Quantitative Aptitude — R.S. Aggarwal", "competitive-exams", 210, 450, "FAIR", "Well used for placement prep. Cover is taped but fully readable."],
  ["GATE ECE Study Material Set (8 booklets)", "competitive-exams", 1400, 3200, "GOOD", "Full coaching set. A few booklets have notes, rest are clean."],
  ["CAT Verbal Ability — Arun Sharma", "competitive-exams", 285, 550, "LIKE_NEW", "Used for two weeks before I decided against CAT."],
  ["Casio FX-991EX Classwiz Scientific Calculator", "scientific-calculators", 950, 1395, "LIKE_NEW", "Bought in second year, used for about three semesters. Display is flawless, all functions tested. Comes with the original slide cover."],
  ["Casio FX-991ES Plus Scientific Calculator", "scientific-calculators", 620, 1095, "GOOD", "Reliable workhorse. Slight scuff on the back, buttons all responsive."],
  ["Casio FX-82MS Scientific Calculator", "scientific-calculators", 340, 595, "GOOD", "Basic model, fine for first year. Cover included."],
  ["Texas Instruments TI-30X IIS", "scientific-calculators", 480, 850, "LIKE_NEW", "Barely used. Solar plus battery."],
  ["Camlin Geometry Box with Compass Set", "drawing-instruments", 120, 260, "GOOD", "All pieces present including the divider. Tin has minor dents."],
  ["Rotring Drawing Set — Compass, Dividers, Extension Bar", "drawing-instruments", 890, 1800, "LIKE_NEW", "Proper German set from first-year engineering drawing. Kept in its case."],
  ["Mini Drafter (Drawing Board Attachment)", "drawing-instruments", 450, 900, "GOOD", "Used for two semesters of engineering graphics. Clamps hold firmly."],
  ["Drawing Board A2 with Clips", "drawing-instruments", 380, 700, "FAIR", "Surface has pencil marks and a few shallow cuts. Structurally fine."],
  ["Logitech M235 Wireless Mouse", "laptop-accessories", 450, 795, "GOOD", "Works perfectly, USB receiver included. Minor shine on the left button."],
  ["Laptop Cooling Pad — 5 Fan", "laptop-accessories", 620, 1299, "LIKE_NEW", "Used for one summer. All fans spin, LED works."],
  ["Dell 65W Laptop Charger (Original)", "laptop-accessories", 880, 1899, "GOOD", "Genuine Dell adapter, pin type. Cable has no fraying."],
  ["USB-C Hub — 6 in 1 (HDMI, USB 3.0, SD)", "laptop-accessories", 750, 1599, "LIKE_NEW", "All ports tested with a MacBook. Bought twice by mistake."],
  ["Laptop Stand — Adjustable Aluminium", "laptop-accessories", 690, 1450, "GOOD", "Sturdy, folds flat. Small scratch on the base."],
  ["boAt Rockerz 450 Bluetooth Headphones", "audio", 890, 1499, "GOOD", "Battery still lasts around 12 hours. Earcups have light wear."],
  ["Sony WH-CH510 Wireless Headphones", "audio", 1650, 2990, "LIKE_NEW", "Used for one semester. Includes charging cable, no box."],
  ["JBL Go 3 Portable Speaker", "audio", 1750, 3499, "LIKE_NEW", "Bought for a fest, used twice. Waterproof, loud for its size."],
  ["Wired Earphones with Mic — boAt Bassheads 100", "audio", 220, 499, "GOOD", "Working fine, good for online classes."],
  ["Arduino Uno R3 with USB Cable", "components-kits", 480, 950, "GOOD", "Used for a mini project. Board is clean, all pins intact."],
  ["Raspberry Pi 4 Model B (4GB) with Case", "components-kits", 3800, 6500, "GOOD", "Ran a home server on it for a year. Includes case and heatsinks, no SD card."],
  ["Electronics Component Kit — Resistors, LEDs, Breadboard", "components-kits", 390, 750, "GOOD", "Leftover from lab work. Breadboard plus a decent assortment of components."],
  ["ESP32 Development Board (2 pieces)", "components-kits", 520, 1100, "LIKE_NEW", "Bought three, used one. Both remaining are untouched."],
  ["Digital Multimeter — DT830D", "components-kits", 310, 650, "GOOD", "Accurate, probes included. Backlight does not work."],
  ["White Lab Coat — Size M", "lab-coats-safety", 240, 550, "GOOD", "Washed and pressed. No stains, two buttons replaced."],
  ["White Lab Coat — Size L", "lab-coats-safety", 260, 550, "LIKE_NEW", "Used for one semester of chemistry lab. Freshly laundered."],
  ["Safety Goggles — Anti-fog", "lab-coats-safety", 110, 250, "GOOD", "Clear, no scratches on the lens."],
  ["Dissection Kit — Full Set", "apparatus", 320, 700, "GOOD", "Complete set in a roll-up pouch. Instruments cleaned and oiled."],
  ["Laboratory Glassware Set — Beakers and Flasks", "apparatus", 450, 1000, "FAIR", "One beaker has a chipped rim; everything else is sound."],
  ["Vernier Caliper — Stainless Steel 150mm", "apparatus", 380, 800, "LIKE_NEW", "Workshop lab requirement. Barely used, reads accurately."],
  ["Classmate Notebooks — Pack of 6 (Unused)", "stationery", 290, 480, "NEW", "Bought a pack too many at the start of term. Still shrink-wrapped."],
  ["Engineering Graph Books — Set of 4", "stationery", 160, 300, "GOOD", "Two are unused, two have a few pages torn out from the back."],
  ["Pilot V5 Pens — Box of 10", "stationery", 340, 550, "NEW", "Unopened box. Blue ink."],
  ["Document File Folders — Set of 12", "stationery", 180, 360, "GOOD", "Used for one placement season. All clasps work."],
  ["Study Table Lamp — LED, Adjustable Arm", "hostel-essentials", 420, 899, "GOOD", "Three brightness levels, all working. Clamp mount."],
  ["Single Bed Mattress — 3 inch Foam", "hostel-essentials", 1200, 3500, "GOOD", "Used for two years with a cover on it throughout. Clean, no sagging."],
  ["Electric Kettle 1.5L", "hostel-essentials", 580, 1299, "GOOD", "Boils fine, auto cut-off works. Slight discolouration inside."],
  ["Storage Trunk — Metal, Lockable", "hostel-essentials", 850, 1800, "GOOD", "Standard hostel trunk. Lock and key included, a few dents."],
  ["Bucket and Mug Set", "hostel-essentials", 140, 300, "GOOD", "Plastic, no cracks."],
  ["Clothes Drying Rack — Foldable", "hostel-essentials", 450, 999, "LIKE_NEW", "Used for one semester. Folds completely flat."],
  ["Wildcraft Backpack 35L", "bags-luggage", 890, 2199, "GOOD", "Carried it through two years. All zips work, no tears. Laptop sleeve intact."],
  ["American Tourister Trolley Bag 55cm", "bags-luggage", 1900, 4500, "GOOD", "Cabin size. Wheels roll smoothly, handle locks properly."],
  ["Laptop Sleeve 15.6 inch", "bags-luggage", 280, 650, "LIKE_NEW", "Padded, water resistant. Used for a few months."],
  ["Duffel Bag 60L", "bags-luggage", 540, 1200, "GOOD", "Good for going home at semester break."],
  ["Yonex Badminton Racket — Nanoray Light", "sports-fitness", 980, 2100, "GOOD", "Restrung two months ago. Grip replaced, no frame cracks."],
  ["Cricket Bat — Kashmir Willow, SH", "sports-fitness", 1250, 2800, "GOOD", "Knocked in properly. Some ball marks on the face, no splits."],
  ["Yoga Mat 6mm", "sports-fitness", 420, 899, "LIKE_NEW", "Used indoors only, cleaned after each use."],
  ["Adjustable Dumbbells — 10kg Pair", "sports-fitness", 1400, 2900, "GOOD", "Plates and collars all present. Light surface rust on one bar."],
  ["Football — Size 5, Nivia", "sports-fitness", 380, 850, "FAIR", "Holds air well but the outer surface is scuffed from ground play."],
];

const STUDENTS = [
  ["Asha Rao", "asha.rao", "21BCS1041", "CSE", "Lotus Block A"],
  ["Rahul Menon", "rahul.menon", "21BCS1187", "CSE", "Lotus Block B"],
  ["Priya Nair", "priya.nair", "22BEC2033", "ECE", "Orchid Block"],
  ["Arjun Sharma", "arjun.sharma", "20BME3012", "MECH", "Banyan Block"],
  ["Sneha Iyer", "sneha.iyer", "22BCS1402", "CSE", "Orchid Block"],
  ["Vikram Patel", "vikram.patel", "21BCE4077", "CIVIL", "Banyan Block"],
  ["Meera Krishnan", "meera.krishnan", "23MCA0118", "MCA", "Lotus Block A"],
  ["Karthik Reddy", "karthik.reddy", "22BEC2190", "ECE", "Banyan Block"],
  ["Ananya Das", "ananya.das", "23MBA0054", "MBA", "Orchid Block"],
  ["Rohan Gupta", "rohan.gupta", "20BME3144", "MECH", "Banyan Block"],
  ["Divya Pillai", "divya.pillai", "21BCS1298", "CSE", "Lotus Block A"],
  ["Imran Qureshi", "imran.qureshi", "22BCE4021", "CIVIL", "Banyan Block"],
] as const;

const PICKUP_SPOTS = [
  "Main Library entrance",
  "Central Canteen",
  "Academic Block A foyer",
  "Sports Complex gate",
  "Hostel Mess courtyard",
  "Admin Block reception",
];

async function main() {
  console.log("Seeding CampusCart…\n");

  fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  // ── Clear, children before parents ──
  await db.auditLog.deleteMany();
  await db.actionRateLimit.deleteMany();
  await db.rateLimit.deleteMany();
  await db.notification.deleteMany();
  await db.report.deleteMany();
  await db.review.deleteMany();
  await db.orderItem.deleteMany();
  await db.subOrder.deleteMany();
  await db.order.deleteMany();
  await db.cartItem.deleteMany();
  await db.productImage.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.session.deleteMany();
  await db.account.deleteMany();
  await db.user.deleteMany();
  console.log("· cleared existing data");

  // ── Categories ──
  const categoryIdBySlug = new Map<string, string>();
  for (const [index, parent] of CATEGORIES.entries()) {
    const created = await db.category.create({
      data: { name: parent.name, slug: parent.slug, icon: parent.icon, position: index },
    });
    categoryIdBySlug.set(parent.slug, created.id);

    for (const [childIndex, [name, slug]] of parent.children.entries()) {
      const child = await db.category.create({
        data: { name, slug, position: childIndex, parentId: created.id },
      });
      categoryIdBySlug.set(slug, child.id);
    }
  }
  console.log(`· ${categoryIdBySlug.size} categories`);

  // ── Users ──
  const passwordHash = await hashPassword(SEED_PASSWORD);
  const userIds: string[] = [];

  for (const [index, [name, handle, rollNumber, department, hostel]] of STUDENTS.entries()) {
    const id = crypto.randomUUID();
    const createdAt = daysAgo(200 - index * 11);

    await db.user.create({
      data: {
        id,
        name,
        email: `${handle}@students.example.edu.in`,
        emailVerified: true,
        rollNumber,
        department,
        hostel,
        phone: `98${String(40000000 + Math.floor(rand() * 9999999)).slice(0, 8)}`,
        upiId: `${handle.replace(".", "")}@okaxis`,
        role: index === 0 ? "ADMIN" : "STUDENT",
        createdAt,
        updatedAt: createdAt,
        accounts: {
          create: {
            id: crypto.randomUUID(),
            accountId: id,
            providerId: "credential",
            password: passwordHash,
            createdAt,
            updatedAt: createdAt,
          },
        },
      },
    });
    userIds.push(id);
  }
  console.log(`· ${userIds.length} students (${STUDENTS[0][0]} is an admin)`);

  // ── Products ──
  const productIds: string[] = [];
  for (const [index, [title, categorySlug, rupees, mrp, condition, description]] of PRODUCTS.entries()) {
    const categoryId = categoryIdBySlug.get(categorySlug);
    if (!categoryId) throw new Error(`Unknown category slug: ${categorySlug}`);

    const id = crypto.randomUUID();
    const slug = `${title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "")}-${id.slice(-6)}`;
    const createdAt = daysAgo(Math.floor(rand() * 75));

    await db.product.create({
      data: {
        id,
        slug,
        title,
        description,
        priceInPaise: rupees * 100,
        mrpInPaise: mrp === null ? null : mrp * 100,
        condition,
        status: "ACTIVE",
        pickupArea: pick(PICKUP_SPOTS),
        viewCount: Math.floor(rand() * 180),
        sellerId: userIds[index % userIds.length]!,
        categoryId,
        createdAt,
        updatedAt: createdAt,
        images: {
          create: Array.from({ length: 1 + Math.floor(rand() * 2) }, (_, i) => ({
            url: writePlaceholder(slug.slice(0, 40), title, i, topLevelOf(categorySlug)),
            storageKey: `seed/${slug.slice(0, 40)}-${i}.svg`,
            width: 800,
            height: 800,
            position: i,
          })),
        },
      },
    });
    productIds.push(id);
  }
  console.log(`· ${productIds.length} listings with placeholder imagery`);

  // ── Carts ──
  let cartCount = 0;
  for (const buyerId of userIds.slice(1, 6)) {
    const picks = new Set<string>();
    while (picks.size < 2 + Math.floor(rand() * 2)) picks.add(pick(productIds));

    for (const productId of picks) {
      const product = await db.product.findUniqueOrThrow({
        where: { id: productId },
        select: { sellerId: true },
      });
      if (product.sellerId === buyerId) continue; // nobody buys their own listing
      await db.cartItem.create({ data: { userId: buyerId, productId } });
      cartCount += 1;
    }
  }
  console.log(`· ${cartCount} cart items`);

  // ── Orders across the lifecycle ──
  // Uses a plain HMAC here rather than importing src/lib/pickup, which is
  // marked `server-only` and cannot load in a bare tsx script.
  const hashCode = (code: string) =>
    crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(code).digest("hex");

  const reservationHours = Number(process.env.RESERVATION_HOURS ?? 48);

  type Scenario = {
    status: "PENDING" | "CONFIRMED" | "READY" | "COMPLETED" | "EXPIRED";
    buyerIndex: number;
    daysOld: number;
    review?: { rating: number; comment: string };
  };

  const SCENARIOS: Scenario[] = [
    { status: "COMPLETED", buyerIndex: 2, daysOld: 12, review: { rating: 5, comment: "Met at the library in ten minutes, book was exactly as described. Smooth." } },
    { status: "COMPLETED", buyerIndex: 4, daysOld: 6, review: { rating: 4, comment: "Good calculator, works fine. Seller was a bit late to the canteen but no problem." } },
    { status: "READY", buyerIndex: 5, daysOld: 1 },
    { status: "CONFIRMED", buyerIndex: 7, daysOld: 1 },
    { status: "PENDING", buyerIndex: 8, daysOld: 0 },
    { status: "EXPIRED", buyerIndex: 3, daysOld: 9 },
  ];

  let orderCount = 0;
  const usedProducts = new Set<string>();

  for (const scenario of SCENARIOS) {
    const buyerId = userIds[scenario.buyerIndex]!;

    const candidate = await db.product.findFirst({
      where: {
        status: "ACTIVE",
        sellerId: { not: buyerId },
        id: { notIn: [...usedProducts] },
      },
      orderBy: { createdAt: "asc" },
    });
    if (!candidate) continue;
    usedProducts.add(candidate.id);

    const placedAt = daysAgo(scenario.daysOld);
    const code = String(Math.floor(rand() * 1_000_000)).padStart(6, "0");
    const terminal = scenario.status === "COMPLETED" || scenario.status === "EXPIRED";

    const order = await db.order.create({
      data: {
        reference: `CC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        buyerId,
        totalInPaise: candidate.priceInPaise,
        placedAt,
        subOrders: {
          create: {
            sellerId: candidate.sellerId,
            status: scenario.status,
            subtotalInPaise: candidate.priceInPaise,
            pickupCodeHash: hashCode(code),
            pickupArea: candidate.pickupArea,
            expiresAt: new Date(placedAt.getTime() + reservationHours * 3600 * 1000),
            confirmedAt: scenario.status === "PENDING" ? null : placedAt,
            completedAt: scenario.status === "COMPLETED" ? new Date(placedAt.getTime() + 3600 * 1000) : null,
            items: {
              create: {
                productId: candidate.id,
                unitPriceInPaise: candidate.priceInPaise,
                titleSnapshot: candidate.title,
              },
            },
          },
        },
      },
      include: { subOrders: true },
    });

    // The listing's own status has to agree with the order it is part of.
    await db.product.update({
      where: { id: candidate.id },
      data:
        scenario.status === "COMPLETED"
          ? { status: "SOLD", soldAt: new Date(placedAt.getTime() + 3600 * 1000) }
          : scenario.status === "EXPIRED"
            ? { status: "ACTIVE" } // reservation lapsed, back on sale
            : { status: "RESERVED" },
    });

    const subOrder = order.subOrders[0]!;

    if (scenario.review) {
      await db.review.create({
        data: {
          subOrderId: subOrder.id,
          authorId: buyerId,
          subjectId: candidate.sellerId,
          rating: scenario.review.rating,
          comment: scenario.review.comment,
          createdAt: new Date(placedAt.getTime() + 2 * 3600 * 1000),
        },
      });
    }

    await db.notification.create({
      data: {
        userId: candidate.sellerId,
        type: scenario.status === "COMPLETED" ? "ITEM_SOLD" : "ORDER_PLACED",
        title: scenario.status === "COMPLETED" ? "Your item sold" : "New order for your listing",
        body: `${candidate.title} — ₹${(candidate.priceInPaise / 100).toFixed(0)}`,
        href: `/sell/orders/${subOrder.id}`,
        createdAt: placedAt,
        readAt: terminal ? placedAt : null,
      },
    });

    orderCount += 1;
  }
  console.log(`· ${orderCount} orders spanning PENDING → COMPLETED → EXPIRED`);

  // ── Reports waiting for a moderator ──
  //
  // Two students flagging the same listing, so the queue demonstrates the
  // thing that actually matters about it: reports group by listing, because
  // three complaints about one item is one decision, not three.
  const reportable = productIds.slice(10, 13);
  const reporters = userIds.slice(3, 6);
  let reportCount = 0;

  if (reportable.length >= 2 && reporters.length >= 3) {
    const sellerOf = new Map(
      (
        await db.product.findMany({
          where: { id: { in: reportable } },
          select: { id: true, sellerId: true },
        })
      ).map((row) => [row.id, row.sellerId]),
    );

    const drafts: { productId: string; reporterId: string; reason: ReportReason; detail: string }[] = [
      {
        productId: reportable[0],
        reporterId: reporters[0],
        reason: "MISLEADING",
        detail: "Says 'like new' but the photo shows the spine is broken.",
      },
      {
        productId: reportable[0],
        reporterId: reporters[1],
        reason: "MISLEADING",
        detail: "Same book was listed last week at half this price.",
      },
      {
        productId: reportable[1],
        reporterId: reporters[2],
        reason: "PROHIBITED_ITEM",
        detail: "This is previous-year exam material, which is not allowed.",
      },
    ];

    for (const draft of drafts) {
      // Never let the seeded reporter be the seller — the action refuses
      // that case, and seed data that the application would reject is a
      // trap for whoever reads it next.
      if (sellerOf.get(draft.productId) === draft.reporterId) continue;
      await db.report.create({ data: draft });
      reportCount += 1;
    }
  }
  console.log(`· ${reportCount} reports waiting in the moderation queue`);

  // ── Recompute denormalised seller ratings ──
  const rated = await db.review.groupBy({
    by: ["subjectId"],
    _avg: { rating: true },
    _count: { rating: true },
  });
  for (const row of rated) {
    await db.user.update({
      where: { id: row.subjectId },
      data: {
        ratingAvg: Math.round((row._avg.rating ?? 0) * 100) / 100,
        ratingCount: row._count.rating,
      },
    });
  }
  console.log(`· recomputed ratings for ${rated.length} sellers`);

  console.log(`\nDone. Sign in with any seeded address, password: ${SEED_PASSWORD}`);
  console.log(`   e.g. ${STUDENTS[1][1]}@students.example.edu.in`);
  console.log(`   admin: ${STUDENTS[0][1]}@students.example.edu.in\n`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
