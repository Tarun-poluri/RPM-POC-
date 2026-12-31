import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase";
import { ButtonLink } from "@/components/ui/button";
import { PUBLIC_PATH } from "@/utils/constant";
import { ROLE_ROUTES, roleFromClaims } from "@/utils/roles";

/**
 * A wrong address, or a record the reader may not see. Someone signed in goes to their own home page;
 * only a signed-out visitor sees this screen.
 */
export default async function NotFound() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const role = data?.claims ? roleFromClaims(data.claims) : null;
  if (role) {
    redirect(ROLE_ROUTES[role].home);
  }

  return (
    <main className="mx-auto flex w-full max-w-[600px] flex-col items-start gap-[18px] px-6 py-12">
      <h1 className="text-[34px] font-bold leading-[1.1]">Page not found</h1>
      <p className="text-[17px] text-muted">Check the address and try again.</p>
      <ButtonLink href={PUBLIC_PATH.START} size="lg" className="sm:w-auto!">
        Go to the start page
      </ButtonLink>
    </main>
  );
}
