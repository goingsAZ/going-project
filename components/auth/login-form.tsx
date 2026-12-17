"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AUTH_DEFAULT_DESTINATION } from "@/lib/auth";
import { safeNextPath } from "@/lib/safe-next-path";
import { forgetRefood } from "@/lib/refood/store";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const next = useSearchParams().get("next");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      // A different account may sign in on this tab: drop the previous one's data.
      forgetRefood();
      router.push(safeNextPath(next, AUTH_DEFAULT_DESTINATION));
      // The shared header is rendered by the root layout, which does not
      // re-render on client navigation by itself.
      router.refresh();
    } catch (error: unknown) {
      setError(
        error instanceof Error ? error.message : "로그인하지 못했어요."
      );
      setIsLoading(false);
    }
  };

  const signUpHref = next
    ? `/auth/sign-up?next=${encodeURIComponent(next)}`
    : "/auth/sign-up";

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>로그인</CardTitle>
          <CardDescription>이메일과 비밀번호를 입력하세요.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">이메일</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder="m@example.com"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">비밀번호</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              <FieldError>{error}</FieldError>
              <Field>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "로그인하는 중…" : "로그인"}
                </Button>
                <FieldDescription className="text-center">
                  아직 계정이 없나요? <Link href={signUpHref}>회원가입</Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
