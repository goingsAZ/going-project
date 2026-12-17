"use client";

import { useActionState } from "react";

import {
  updateDisplayName,
  type ProfileFormState,
} from "@/app/settings/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const initialState: ProfileFormState = { status: "idle" };

export function ProfileForm({
  email,
  displayName,
}: {
  email: string;
  displayName: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateDisplayName,
    initialState
  );

  return (
    <Card>
      <CardContent>
        <form action={formAction}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="profile-email">이메일</FieldLabel>
              <Input id="profile-email" type="email" value={email} readOnly />
            </Field>
            <Field data-invalid={state.status === "error" || undefined}>
              <FieldLabel htmlFor="profile-display-name">이름</FieldLabel>
              <Input
                id="profile-display-name"
                name="displayName"
                defaultValue={displayName}
                maxLength={50}
                placeholder="예: 엄마"
                aria-invalid={state.status === "error" || undefined}
              />
              {state.status === "error" ? (
                <FieldError>{state.message}</FieldError>
              ) : state.status === "saved" ? (
                <FieldDescription role="status">{state.message}</FieldDescription>
              ) : null}
            </Field>
            <Field>
              <Button type="submit" disabled={isPending}>
                {isPending ? "저장하는 중…" : "저장"}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
