import { ButtonLink } from "@/components/ui/button";
import { PUBLIC_PATH } from "@/utils/constant";

/** A wrong address, or a record the reader may not see. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[600px] flex-col items-start gap-[18px] px-6 py-12">
      <h1 className="text-[34px] font-bold leading-[1.1]">Page not found</h1>
      <p className="text-[17px] text-muted">Check the address. It may belong to a record you can&apos;t open.</p>
      <ButtonLink href={PUBLIC_PATH.START} size="lg" className="sm:w-auto!">
        Go to the start page
      </ButtonLink>
    </main>
  );
}
