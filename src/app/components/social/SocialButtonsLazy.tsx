"use client";
import { useEffect, useState, type ComponentProps, type ComponentType } from "react";
import type SocialButtonsType from "./SocialButtons";

type Props = ComponentProps<typeof SocialButtonsType>;

/**
 * PERF-03: the social sign-in buttons load after the login or signup page has hydrated. They render nothing until
 * the BE says which providers have keys anyway, so this only moves their code (and the API client it pulls in, about
 * 30 KiB gzip on /login) out of the page's first load. A plain `import()`, because `next/dynamic` adds its own code.
 */
export default function SocialButtonsLazy(props: Props) {
  const [Buttons, setButtons] = useState<ComponentType<Props> | null>(null);
  useEffect(() => {
    let live = true;
    import("./SocialButtons").then(
      (m) => {
        if (live) setButtons(() => m.default);
      },
      () => {}
    );
    return () => {
      live = false;
    };
  }, []);
  return Buttons ? <Buttons {...props} /> : null;
}
