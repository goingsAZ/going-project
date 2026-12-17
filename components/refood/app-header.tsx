import Link from "next/link";

import { LogoutButton } from "@/components/auth/logout-button";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export async function AppHeader() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;

  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-4 py-2">
        <Link href="/" className="font-heading text-lg font-semibold">
          refood
        </Link>
        <nav aria-label="계정" className="flex items-center gap-1">
          {signedIn ? (
            <>
              <Link
                href="/settings"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                설정
              </Link>
              <LogoutButton />
            </>
          ) : (
            <Link
              href="/auth/login"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              로그인
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
