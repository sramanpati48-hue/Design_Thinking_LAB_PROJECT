"use server";

import { DEMO } from "@/lib/demo/mode";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { consume, retryMessage } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { productSlug } from "@/lib/slug";
import {
  MAX_IMAGES_PER_LISTING,
  UploadError,
  deleteStoredImage,
  storeListingImage,
} from "@/lib/upload";
import type { ListingField, ListingFormState } from "@/lib/action-state";

const CONDITIONS = ["NEW", "LIKE_NEW", "GOOD", "FAIR", "POOR"] as const;

/** ₹2,00,000 is far above anything a student resells, and well under int overflow. */
const MAX_PRICE_RUPEES = 200_000;

const schema = z.object({
  title: z.string().trim().min(6, "Give it a name a buyer would search for — at least 6 characters.").max(120),
  description: z
    .string()
    .trim()
    .min(20, "Say a little more: condition, age, what's included. At least 20 characters.")
    .max(2000),
  price: z.coerce
    .number({ error: "Enter the price in rupees." })
    .int("Round to the nearest rupee.")
    .min(1, "Enter the price in rupees.")
    .max(MAX_PRICE_RUPEES, `The most you can list for is ₹${MAX_PRICE_RUPEES.toLocaleString("en-IN")}.`),
  mrp: z
    .union([z.literal(""), z.coerce.number().int().min(1).max(MAX_PRICE_RUPEES * 5)])
    .optional(),
  condition: z.enum(CONDITIONS, { error: "Pick the condition." }),
  categoryId: z.string().min(1, "Pick a category."),
  pickupArea: z.string().min(1, "Pick where you'd rather meet."),
});

function fail(
  message: string,
  field: ListingField,
  values: Record<string, string>,
): ListingFormState {
  return { status: "error", message, field, values };
}

/**
 * Create a listing.
 *
 * Images are processed *before* the row is written and cleaned up if the
 * write fails, so a half-made listing never points at blobs that are not
 * there, and a rejected upload never leaves orphans on disk.
 */
export async function createListing(
  _previous: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  if (DEMO) {
    return {
      status: "error",
      message:
        "Listing is off in the demo build: there is no database to store a listing in and nowhere to put its photographs. Everything else works.",
      field: null,
      values: {},
    };
  }

  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Fsell");

  /* Metered before anything is parsed or any image is decoded. A limiter
     that runs after the expensive part has already protected nothing. */
  const quota = await consume("createListing", session.user.id);
  if (!quota.ok) {
    return fail(retryMessage(quota.retryAfterSeconds), null, {
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      price: String(formData.get("price") ?? ""),
      mrp: String(formData.get("mrp") ?? ""),
      condition: String(formData.get("condition") ?? ""),
      categoryId: String(formData.get("categoryId") ?? ""),
      pickupArea: String(formData.get("pickupArea") ?? ""),
    });
  }

  const raw = {
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    price: String(formData.get("price") ?? ""),
    mrp: String(formData.get("mrp") ?? ""),
    condition: String(formData.get("condition") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    pickupArea: String(formData.get("pickupArea") ?? ""),
  };
  const values = { ...raw };

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(issue.message, (issue.path[0] as ListingField) ?? null, values);
  }

  const priceInPaise = parsed.data.price * 100;
  const mrpInPaise =
    parsed.data.mrp === "" || parsed.data.mrp === undefined ? null : parsed.data.mrp * 100;

  /* The database enforces this too (`product_mrp_above_price`), but a check
     constraint violation surfaces as a 500, not as a sentence a student can
     act on. */
  if (mrpInPaise !== null && mrpInPaise <= priceInPaise) {
    return fail(
      "The original price has to be higher than what you're asking, or leave it blank.",
      "mrp",
      values,
    );
  }

  if (!env.CAMPUS_PICKUP_AREAS.includes(parsed.data.pickupArea)) {
    return fail("Pick one of the listed meeting places.", "pickupArea", values);
  }

  const category = await db.category.findUnique({
    where: { id: parsed.data.categoryId },
    select: { id: true },
  });
  if (!category) return fail("Pick a category.", "categoryId", values);

  const photos = formData
    .getAll("photos")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (photos.length === 0) {
    return fail("Add at least one photo — listings without one are almost never answered.", "photos", values);
  }
  if (photos.length > MAX_IMAGES_PER_LISTING) {
    return fail(`Up to ${MAX_IMAGES_PER_LISTING} photos.`, "photos", values);
  }

  const stored: Awaited<ReturnType<typeof storeListingImage>>[] = [];
  try {
    for (const photo of photos) {
      stored.push(await storeListingImage(photo));
    }
  } catch (error) {
    await Promise.all(stored.map((image) => deleteStoredImage(image.storageKey)));
    if (error instanceof UploadError) return fail(error.message, "photos", values);
    throw error;
  }

  let slug: string;
  try {
    const product = await db.product.create({
      data: {
        // Replaced immediately below: the slug needs the generated id.
        slug: `pending-${crypto.randomUUID()}`,
        title: parsed.data.title,
        description: parsed.data.description,
        priceInPaise,
        mrpInPaise,
        condition: parsed.data.condition,
        status: "ACTIVE",
        pickupArea: parsed.data.pickupArea,
        sellerId: session.user.id,
        categoryId: category.id,
        images: {
          create: stored.map((image, index) => ({
            url: image.url,
            storageKey: image.storageKey,
            width: image.width,
            height: image.height,
            blurDataUrl: image.blurDataUrl,
            position: index,
          })),
        },
      },
      select: { id: true },
    });

    slug = productSlug(parsed.data.title, product.id);
    await db.product.update({ where: { id: product.id }, data: { slug } });
  } catch (error) {
    await Promise.all(stored.map((image) => deleteStoredImage(image.storageKey)));
    throw error;
  }

  revalidatePath("/", "layout");
  redirect(`/listing/${slug}`);
}

/**
 * Take a listing off the market.
 *
 * REMOVED rather than deleted: `OrderItem.product` is `onDelete: Restrict`, so
 * a listing that has ever been part of an order cannot be erased without
 * taking somebody's order history with it. A withdrawal is also reversible,
 * and a delete is not.
 *
 * Scoped by `sellerId` in the `where` clause. A listing belonging to another
 * student does not match, so there is no fetch-then-check gap to get wrong —
 * which is exactly how an IDOR gets written.
 */
export async function withdrawListing(formData: FormData): Promise<void> {
  if (DEMO) return;
  const session = await getSession();
  if (!session) return;

  const id = z.string().min(1).max(40).safeParse(formData.get("productId"));
  if (!id.success) return;

  await db.$transaction(async (tx) => {
    const { count } = await tx.product.updateMany({
      where: {
        id: id.data,
        sellerId: session.user.id,
        /* A RESERVED item is spoken for: pulling it would strand a buyer who
           is on their way to meet you. Cancel the order first. */
        status: { in: ["ACTIVE", "DRAFT"] },
      },
      data: { status: "REMOVED" },
    });

    /* Nothing changed — wrong owner, or already withdrawn. Say nothing
       rather than notify people about a non-event. */
    if (count === 0) return;

    /* Anyone holding this in their cart has just had it pulled out from
       under them. A cart is only intent, so nothing is broken, but they
       would otherwise discover it at checkout as a failure — and a failure
       at the till reads like the site's fault rather than the seller's
       change of mind. Told now, it is just news.

       The cart rows are left in place on purpose. Deleting them would make
       the item vanish with no explanation; the cart already renders an
       unavailable line honestly. */
    const product = await tx.product.findUnique({
      where: { id: id.data },
      select: { title: true },
    });

    const holders = await tx.cartItem.findMany({
      where: { productId: id.data, userId: { not: session.user.id } },
      select: { userId: true },
    });

    if (holders.length === 0 || !product) return;

    await tx.notification.createMany({
      data: holders.map((holder) => ({
        userId: holder.userId,
        type: "LISTING_REMOVED" as const,
        title: "Something in your cart was withdrawn",
        body: `The seller has taken "${product.title}" off CampusCart.`,
        href: "/cart",
      })),
    });
  });

  revalidatePath("/", "layout");
}

/** Put a withdrawn listing back up. */
export async function relistListing(formData: FormData): Promise<void> {
  if (DEMO) return;
  const session = await getSession();
  if (!session) return;

  const id = z.string().min(1).max(40).safeParse(formData.get("productId"));
  if (!id.success) return;

  await db.product.updateMany({
    where: { id: id.data, sellerId: session.user.id, status: "REMOVED" },
    data: { status: "ACTIVE" },
  });

  revalidatePath("/", "layout");
}
