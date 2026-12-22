import Link from "next/link";
import { Button } from "@/app/components/ui/button";
import { RouteMessage } from "@/app/components/errors/RouteError";
import { ERROR_COPY } from "@/app/components/errors/errorCopy";
import { MarketingHeader } from "./globals/MarketingHeader";

/** ARCH-04: an unknown release (`/updates/[version]` calls `notFound()`), inside the marketing shell, with the code header (no CMS read). */
export default function MarketingNotFound() {
  return (
    <>
      <MarketingHeader current="" header={undefined} />
      <RouteMessage place="section" icon="missing" title={ERROR_COPY.notFoundTitle} body={ERROR_COPY.notFoundBody}>
        <Button asChild>
          <Link href="/updates">See all updates</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">{ERROR_COPY.homePublic}</Link>
        </Button>
      </RouteMessage>
    </>
  );
}
