"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { forgetRefood } from "@/lib/refood/store";
import { createClient } from "@/lib/supabase/client";

export function LogoutButton() {
  const router = useRouter();

  const logout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    forgetRefood();
    router.push("/auth/login");
    // Re-render the server layout so the shared header drops the signed-in state.
    router.refresh();
  };

  return (
    <Button variant="ghost" size="sm" onClick={logout}>
      로그아웃
    </Button>
  );
}
