import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/auth/profile-form";
import { ScreenHeader } from "@/components/refood/screen";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) {
    redirect("/auth/login?next=/settings");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", userId)
    .single();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="설정" description="내 프로필을 확인하고 이름을 바꿔요." />
      <ProfileForm
        email={profile?.email ?? data.claims.email ?? ""}
        displayName={profile?.display_name ?? ""}
      />
    </div>
  );
}
