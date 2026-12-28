import type { ReactNode } from "react";
import { headers } from "next/headers";
import { NONCE_HEADER } from "@/lib/csp";
import { getHomeContent } from "@/cms/load";
import { MarketingShell } from "./MarketingShell";
import "./marketing.css";

/** RD-6: the marketing layout (see `MarketingShell`). CMS-01: the header and footer come from `getHomeContent()`. */
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const { header, footer } = await getHomeContent();
  // SEC-10: the request's CSP nonce, for the inline mode script.
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    <MarketingShell header={header} footer={footer} nonce={nonce}>
      {children}
    </MarketingShell>
  );
}
