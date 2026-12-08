import type { ReactNode } from "react";
import { getHomeContent } from "@/cms/load";
import { MarketingShell } from "./MarketingShell";
import "./marketing.css";

/** RD-6: the marketing layout (see `MarketingShell`). CMS-01: the header and footer come from `getHomeContent()`. */
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const { header, footer } = await getHomeContent();
  return (
    <MarketingShell header={header} footer={footer}>
      {children}
    </MarketingShell>
  );
}
