import Image from "next/image";
import { SHOT_QUALITY, SHOT_SIZES } from "../../imageSizes";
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
      quality={SHOT_QUALITY}
      sizes={size === "case" ? SHOT_SIZES.phoneCase : SHOT_SIZES.phoneTile}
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

/**
 * DEV-02 (plan 63 §3): one 16:10 screen of the case study's gallery, radius 16, with its caption visible. Lazy;
 * two columns from 760px inside the 1280px page, one below.
 */
export function ScreenFigure({ image }: { image: MediaImage }) {
  if (!image.src) return null;
  return (
    <figure className="b-shot-fig">
      <Image
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        quality={SHOT_QUALITY}
        sizes={SHOT_SIZES.figure}
        className="b-shot"
      />
      {image.caption && <figcaption className="b-shot-cap">{image.caption}</figcaption>}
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
      quality={SHOT_QUALITY}
      sizes={SHOT_SIZES.screen}
      className="b-screen"
    />
  );
}
