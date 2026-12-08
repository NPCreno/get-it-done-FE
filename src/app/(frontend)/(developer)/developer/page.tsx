import type { Metadata } from "next";
import { ProfileView } from "@/features/developer/components/bento/ProfileView";
import { getDeveloperData } from "@/features/developer/getDeveloperData";

const { profile } = getDeveloperData();

export const metadata: Metadata = {
  title: `${profile.name} · ${profile.role}`,
  description: profile.headline,
  alternates: { canonical: "/developer" },
};

/** `/developer`: the Bento profile grid (boards "Bento · profile", desktop and mobile). */
export default function DeveloperPage() {
  return <ProfileView data={getDeveloperData()} />;
}
