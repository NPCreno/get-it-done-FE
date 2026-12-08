import Image from "next/image";
import type { MediaImage } from "../../types";

/**
 * A rounded 9:19.5 phone screen with its caption under it (HC-Spec §4). Renders nothing without an image:
 * never a grey placeholder box (HC-Spec §6). Captions stay visible; alt text names the screen.
 */
export function PhoneShot({ image, size, showCaption = true }: { image?: MediaImage; size: "tile" | "case"; showCaption?: boolean }) {
  if (!image?.src) return null;
  const img = (
    <Image
      src={image.src}
      alt={image.alt}
      width={image.width}
      height={image.height}
      sizes={size === "case" ? "170px" : "86px"}
      className={`b-phone b-phone--${size}`}
    />
  );
  if (!showCaption || !image.caption) return img;
  return (
    <figure className="b-phone-fig">
      {img}
      <figcaption className="b-phone-cap">{image.caption}</figcaption>
    </figure>
  );
}

/** The 16:10 screen for a `media: 'screen'` project. Only the featured cover is `priority`. */
export function ScreenShot({ image, priority = false }: { image?: MediaImage; priority?: boolean }) {
  if (!image?.src) return null;
  return (
    <Image
      src={image.src}
      alt={image.alt}
      width={image.width}
      height={image.height}
      priority={priority}
      sizes="(min-width: 1024px) 420px, 100vw"
      className="b-screen"
    />
  );
}
