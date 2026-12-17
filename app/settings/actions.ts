"use server";

import { refresh } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type ProfileFormState = {
  status: "idle" | "saved" | "error";
  message?: string;
};

const MAX_DISPLAY_NAME_LENGTH = 50;

export async function updateDisplayName(
  _prev: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    return { status: "error", message: "다시 로그인해 주세요." };
  }

  const raw = formData.get("displayName");
  const displayName = typeof raw === "string" ? raw.trim() : "";
  if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    return {
      status: "error",
      message: `이름은 ${MAX_DISPLAY_NAME_LENGTH}자까지 쓸 수 있어요.`,
    };
  }

  // RLS limits this to the caller's own row; updated_at is set by the database.
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName || null })
    .eq("id", userId);
  if (error) {
    return { status: "error", message: "저장하지 못했어요. 다시 시도해 주세요." };
  }

  refresh();
  return { status: "saved", message: "저장했어요." };
}
