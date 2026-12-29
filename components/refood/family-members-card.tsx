"use client";

import { useRef, useState, type FormEvent } from "react";
import { PencilIcon, UserMinusIcon, UsersIcon } from "lucide-react";

import { ConfirmDelete } from "@/components/refood/confirm-delete";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import {
  addMember,
  currentMembers,
  memberNameError,
  removeMember,
  renameMember,
  type FamilyMember,
  type RefoodState,
} from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

/** The account's family members, who can react to meals. */
export function FamilyMembersCard() {
  const state = useRefood();
  const [editing, setEditing] = useState<string | null>(null);
  const members = state ? currentMembers(state) : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>식구</h2>
        </CardTitle>
        <CardDescription>
          식사 기록에서 반응을 남길 식구예요. 이름을 바꾸면 지난 기록에도 바뀐 이름이 보여요.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {state === null ? (
          <Skeleton className="h-16 w-full rounded-2xl" />
        ) : (
          <>
            {members.length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <UsersIcon />
                  </EmptyMedia>
                  <EmptyTitle>아직 식구가 없어요</EmptyTitle>
                  <EmptyDescription>
                    식구를 추가하면 식사 기록에서 누가 잘 먹었는지 남길 수 있어요.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ItemGroup aria-label="식구 목록" className="gap-2">
                {members.map((member) =>
                  editing === member.id ? (
                    <Item key={member.id} role="listitem" data-name={member.name} variant="outline" size="sm">
                      <RenameForm
                        state={state}
                        member={member}
                        onDone={() => setEditing(null)}
                      />
                    </Item>
                  ) : (
                    <Item key={member.id} role="listitem" data-name={member.name} variant="outline" size="sm">
                      <ItemContent>
                        <ItemTitle>{member.name}</ItemTitle>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`${member.name} 이름 바꾸기`}
                          onClick={() => setEditing(member.id)}
                        >
                          <PencilIcon />
                        </Button>
                        <ConfirmDelete
                          trigger={
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label={`${member.name} 빼기`}
                            />
                          }
                          title={`${withObjectParticle(member.name)} 식구에서 뺄까요?`}
                          description="앞으로 남기는 식사 기록에서 빠지고 되돌릴 수 없어요. 지난 식사 기록의 반응은 그대로 남아요."
                          confirmLabel="빼기"
                          onConfirm={() =>
                            updateRefood((current) => removeMember(current, member.id))
                          }
                        >
                          <UserMinusIcon />
                        </ConfirmDelete>
                      </ItemActions>
                    </Item>
                  )
                )}
              </ItemGroup>
            )}
            <AddForm state={state} />
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** "남편을", "아빠를": picks the object particle by the name's last syllable. */
function withObjectParticle(name: string): string {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${name}을(를)`;
  return `${name}${code % 28 === 0 ? "를" : "을"}`;
}

function AddForm({ state }: { state: RefoodState }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = memberNameError(state, name);
    setError(problem);
    if (problem) return;
    // A double tap must not add the member twice while saving.
    if (saving.current) return;
    saving.current = true;
    // Keep what was typed when saving fails, so it can be tried again.
    const saved = await updateRefood((current) => addMember(current, name));
    saving.current = false;
    if (saved) setName("");
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor="member-name">새 식구 이름</FieldLabel>
        <div className="flex gap-2">
          <Input
            id="member-name"
            placeholder="예: 첫째"
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
          />
          <Button type="submit">추가</Button>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </form>
  );
}

function RenameForm({
  state,
  member,
  onDone,
}: {
  state: RefoodState;
  member: FamilyMember;
  onDone: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [error, setError] = useState<string | null>(null);
  const inputId = `member-rename-${member.id}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = memberNameError(state, name, member.id);
    setError(problem);
    if (problem) return;
    if (await updateRefood((current) => renameMember(current, member.id, name))) onDone();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={inputId} className="sr-only">
          {member.name}의 새 이름
        </FieldLabel>
        <div className="flex gap-2">
          <Input
            id={inputId}
            autoFocus
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
          />
          <Button type="submit">저장</Button>
          <Button type="button" variant="outline" onClick={onDone}>
            취소
          </Button>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </form>
  );
}
