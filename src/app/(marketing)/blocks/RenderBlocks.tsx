import type { ComponentType } from "react";
import type { BlockType, HomeBlock } from "../home.content";
import { CtaBand } from "./CtaBand";
import { FeatureIndex } from "./FeatureIndex";
import { FeatureSplit } from "./FeatureSplit";
import { HabitShowcase } from "./HabitShowcase";
import { Hero } from "./Hero";
import { Steps } from "./Steps";

/** Each block type's component (Payload's `blockType` → component map). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each entry takes its own block type
export const BLOCK_COMPONENTS: Record<BlockType, ComponentType<{ block: any }>> = {
  hero: Hero,
  featureSplit: FeatureSplit,
  habitShowcase: HabitShowcase,
  featureIndex: FeatureIndex,
  steps: Steps,
  ctaBand: CtaBand,
};

/** Renders the blocks in order. A block whose type is unknown (for example from a newer CMS) renders nothing. */
export function RenderBlocks({ blocks }: { blocks: readonly HomeBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        const Component = Object.hasOwn(BLOCK_COMPONENTS, block.blockType) ? BLOCK_COMPONENTS[block.blockType] : undefined;
        return Component ? <Component key={`${block.blockType}-${i}`} block={block} /> : null;
      })}
    </>
  );
}
