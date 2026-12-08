import type { Skill } from "../../types";
import { Short } from "./BentoGrid";

/**
 * A comma list of skills, with its mobile wording: `nameShort` replaces a name and `omitShort` drops it under
 * 760px. `last` joins the final item (", " or " and ").
 */
export function SkillList({ skills, last = ", " }: { skills: Skill[]; last?: string }) {
  const join = (items: string[]) => items.map((n, i) => (i === 0 ? n : `${i === items.length - 1 ? last : ", "}${n}`)).join("");
  const long = join(skills.map((s) => s.name));
  const short = join(skills.filter((s) => !s.omitShort).map((s) => s.nameShort ?? s.name));
  return <Short long={long} short={short} />;
}
