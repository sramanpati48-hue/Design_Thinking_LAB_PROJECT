/**
 * Photographs for seeded listings.
 *
 * Real listings carry the seller's own photos through the upload pipeline.
 * These stand in for the demo catalogue: real product photographs from
 * Unsplash, whose licence grants an irrevocable worldwide right to download,
 * copy, modify, distribute and use the images for free, commercially, with no
 * attribution required. The only bars are reselling unaltered copies and
 * assembling them into a competing photo service, neither of which this does.
 * They are committed to the repository rather than hot-linked, so the app
 * runs with no network and nothing breaks if a URL moves.
 *
 * The photograph is chosen by matching the listing title against the table
 * below, most specific pattern first — so "laptop cooling pad" is not served
 * the laptop stand it would also match. Where a family has more than one
 * photograph, the choice is hashed from the storage key, so a listing always
 * shows the same picture and a grid of twenty textbooks is not twenty copies
 * of one image.
 */

/** FNV-1a. Deterministic, so a listing never changes picture between runs. */
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** How many variants each family has in public/products. */
const VARIANTS: Record<string, number> = {
  book: 5, calculator: 2, headphones: 2, speaker: 2, backpack: 2, trolley: 2,
  kettle: 2, notebook: 2, pens: 2, pcb: 2, glassware: 2, labcoat: 2, mouse: 2,
  dumbbell: 2, bat: 2, ball: 2, laptopstand: 2, drafting: 2, goggles: 2,
  folder: 2, charger: 2, sleeve: 2, mattress: 2, bucket: 2,
};

/* Most specific pattern first. Several product types share a family where the
   photograph is honest for both — a multimeter and a dev board are both bench
   electronics, a flask and a beaker are both lab glass. */
const MATCHERS: Array<[RegExp, string]> = [
  [/cooling pad/i, "laptopstand"],
  [/laptop sleeve|sleeve/i, "sleeve"],
  [/laptop stand|stand/i, "laptopstand"],
  [/charger|adapter/i, "charger"],
  [/mouse/i, "mouse"],
  [/headphone|earphone|rockerz|wh-ch/i, "headphones"],
  [/speaker|jbl|boombox/i, "speaker"],
  [/multimeter/i, "pcb"],
  [/arduino|raspberry|esp32|component kit|resistor|breadboard|development board/i, "pcb"],
  [/drawing board|drafter|geometry box|drawing set|rotring|compass|divider/i, "drafting"],
  [/graph book|notebook|classmate|register/i, "notebook"],
  [/pen|pencil|marker/i, "pens"],
  [/folder|document file/i, "folder"],
  [/lab coat|apron/i, "labcoat"],
  [/goggle|safety/i, "goggles"],
  [/glassware|beaker|flask|dissection|burette|pipette/i, "glassware"],
  [/trolley|suitcase|luggage|duffel/i, "trolley"],
  [/backpack|rucksack|wildcraft|bag/i, "backpack"],
  [/kettle|heater|induction/i, "kettle"],
  [/mattress|pillow|bedsheet|quilt/i, "mattress"],
  [/bucket|mug|drying rack|rack|hanger/i, "bucket"],
  [/dumbbell|weight|kettlebell/i, "dumbbell"],
  [/cricket bat|bat|racket|racquet/i, "bat"],
  [/football|volleyball|basketball|ball/i, "ball"],
  [/calculator|casio|classwiz|fx-/i, "calculator"],
  /* Everything left in this catalogue is a book: every textbook, every set of
     solved papers, every study-material bundle. */
  [/.*/, "book"],
];

export function productPhotoFamily(title: string): string {
  for (const [pattern, family] of MATCHERS) if (pattern.test(title)) return family;
  return "book";
}

/** The served path of the photograph for a listing, e.g. /products/book-c.jpg */
export function productPhoto(title: string, key: string): string {
  const family = productPhotoFamily(title);
  const count = VARIANTS[family] ?? 1;
  const variant = String.fromCharCode(97 + (hash(key) % count)); // a, b, c…
  return `/products/${family}-${variant}.jpg`;
}

export function placeholderInitials(title: string): string {
  const letters = title
    .split(/\s+/)
    .filter((word) => /^[A-Za-z0-9]/.test(word))
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
  return letters || "–";
}
