"use client";

import { DepthField } from "@/components/reactdrops/depth-field";

/**
 * The hero's three-dimensional side: a slowly rotating cloud of the
 * photographs students have actually put up, drifting toward the viewer.
 *
 * `showText={false}` because DepthField ships its own heading and buttons
 * and we already have our own. All it contributes here is the image field.
 *
 * The vanishing point is pushed to the right so the cloud emanates from
 * the side of the layout rather than from behind the headline — with the
 * default centre origin the images pass straight through the text.
 *
 * `background="transparent"` lets the sheet and its grain show through.
 * The component otherwise paints its own backdrop over them.
 *
 * It handles `prefers-reduced-motion` itself: the field composes once and
 * then holds still, which is why there is no branch for it here. That was
 * checked in the vendored source, not assumed from the documentation.
 */
export function HeroField({ images }: { images: readonly string[] }) {
  return (
    <DepthField
      images={images}
      showText={false}
      imageOrigin="center-right"
      background="transparent"
      height="100%"
      /* Slow. The default 5 units/second is tuned for a full-bleed
         landing page where the field is the only thing happening; beside
         a block of text that someone is trying to read, anything brisk
         pulls the eye off the words. */
      speed={2.2}
      rotationSpeed={5}
      rotationDirection="clockwise"
      /* A short entrance so the cloud assembles as the page settles,
         rather than being fully present before the headline has faded
         in. It lines up with the hero's own stagger. */
      entryDuration={2.2}
      entryDelay={0.35}
      entryBurst={34}
      /* Scroll gives it a gentle push. Keeping this well below the
         default 50 means the cloud acknowledges scrolling without
         lurching every time someone moves the page. */
      scrollBoost={16}
      spread={16}
      depth={52}
      count={30}
      imageSize={5.4}
      imageRadius={10}
      className="size-full"
    />
  );
}
