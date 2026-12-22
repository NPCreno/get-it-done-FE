"use client";
import { usePathname } from "next/navigation";
import RouteError from "@/app/components/errors/RouteError";
import { ERROR_COPY, pageNameFor } from "@/app/components/errors/errorCopy";

/** ARCH-04: a signed-in page that failed, inside the shell (the layout above stays). */
export default function SignedInError({ error, retry }: { error: unknown; retry: () => void }) {
  const pathname = usePathname();
  return (
    <RouteError
      error={error}
      retry={retry}
      place="app"
      pageName={pageNameFor(pathname)}
      homeHref="/dashboard"
      homeLabel={ERROR_COPY.home}
    />
  );
}
