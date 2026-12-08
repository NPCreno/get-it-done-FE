import KitGallery from "./KitGallery";

/** R1: the kit gallery, development only (the `dev.tsx` page extension exists only in `next dev`). */
export default async function KitPage({ searchParams }: { searchParams: Promise<{ only?: string }> }) {
  const { only } = await searchParams;
  return <KitGallery only={only} />;
}
