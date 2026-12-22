import { Suspense } from "react";
import BulletinPreview from "./BulletinPreview";

/**
 * DEV-05: the Bulletin dashboard (FEAT-16) with a decorated sample layout, development only (the `dev.tsx` page
 * extension exists only in `next dev`). Sample data from the demo's fake API; the layout and stickers are made up.
 * For the portfolio screenshot (`scripts/capture-portfolio.mjs --only bulletin`).
 */
export default function BulletinDevPage() {
  return (
    <Suspense fallback={null}>
      <BulletinPreview />
    </Suspense>
  );
}
