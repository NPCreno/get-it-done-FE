import type { ReactNode } from "react";
import { Inter, Space_Grotesk } from "next/font/google";
import { bentoCopy } from "@/features/developer/content/copy";
import "@/features/developer/bento.css";

/**
 * DEV-01c (plan 60): the developer portfolio's own layout: no app shell, no marketing layout. It is light only
 * and scoped to `.bento-root`, which ignores the `data-theme`/`data-mode` the root layout puts on <html>.
 * Space Grotesk and Inter load here only (review decision 10), as CSS variables on `.bento-root`.
 */
const head = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap", variable: "--b-font-head" });
const body = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--b-font-body" });

export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`bento-root ${head.variable} ${body.variable}`}>
      <a href="#main" className="b-skip">
        {bentoCopy.skipLink}
      </a>
      {children}
    </div>
  );
}
