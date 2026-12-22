import Link from "next/link";
import { Button } from "@/app/components/ui/button";
import { RouteMessage } from "@/app/components/errors/RouteError";
import { ERROR_COPY } from "@/app/components/errors/errorCopy";

/** ARCH-04: `notFound()` anywhere in the site without a closer `not-found.tsx` (`/developer` has its own). */
export default function SiteNotFound() {
  return (
    <RouteMessage place="page" icon="missing" title={ERROR_COPY.notFoundTitle} body={ERROR_COPY.notFoundBody}>
      <Button asChild>
        <Link href="/">{ERROR_COPY.homePublic}</Link>
      </Button>
    </RouteMessage>
  );
}
