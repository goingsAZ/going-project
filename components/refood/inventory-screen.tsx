"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { RefrigeratorIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react";

import { ConfirmDelete } from "@/components/refood/confirm-delete";
import { ScreenHeader, ScreenSkeleton } from "@/components/refood/screen";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/ui/autocomplete";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { daysBetween, formatMonthDay, todayIso, type IsoDate } from "@/lib/refood/date";
import { INGREDIENT_SUGGESTIONS } from "@/lib/refood/recipes";
import {
  addIngredient,
  deleteIngredient,
  discardedCount,
  discardIngredient,
  expiryStatus,
  hasIngredient,
  markUsedUp,
  normalizeName,
  sortedInventory,
  type InventoryItem,
} from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

export function InventoryScreen() {
  const state = useRefood();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="냉장고"
        description="유통기한이 가까운 재료부터 보여요."
      />
      {state === null ? (
        <ScreenSkeleton />
      ) : (
        <>
          <RegisterForm isInInventory={(name) => hasIngredient(state, name)} />
          <InventoryList
            items={sortedInventory(state)}
            discarded={discardedCount(state)}
          />
        </>
      )}
    </div>
  );
}

type Draft = { name: string; expiresOn: IsoDate };

function RegisterForm({
  isInInventory,
}: {
  isInInventory: (name: string) => boolean;
}) {
  const [name, setName] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [errors, setErrors] = useState<{ name?: string; expiresOn?: string }>({});
  const [duplicate, setDuplicate] = useState<Draft | null>(null);
  const saving = useRef(false);

  async function save(draft: Draft) {
    // A double tap must not register the same ingredient twice while saving.
    if (saving.current) return;
    saving.current = true;
    // Keep what was typed when saving fails, so it can be tried again.
    const saved = await updateRefood((state) =>
      addIngredient(state, draft, todayIso())
    );
    saving.current = false;
    if (!saved) return;
    setName("");
    setExpiresOn("");
    setDuplicate(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = { name: normalizeName(name), expiresOn };
    const nextErrors = {
      name: draft.name ? undefined : "재료 이름을 입력해 주세요.",
      expiresOn: draft.expiresOn ? undefined : "유통기한을 골라 주세요.",
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.expiresOn) return;

    if (isInInventory(draft.name)) {
      setDuplicate(draft);
      return;
    }
    save(draft);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>재료 등록</CardTitle>
        <CardDescription>
          목록에서 고르면 메뉴 추천에 바로 쓰여요. 없는 이름은 직접 적어도 돼요.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate>
          <FieldGroup>
            <Field data-invalid={!!errors.name || undefined}>
              <FieldLabel htmlFor="ingredient-name">재료 이름</FieldLabel>
              <Autocomplete
                items={INGREDIENT_SUGGESTIONS}
                value={name}
                onValueChange={(value) => {
                  setName(value);
                  setDuplicate(null);
                }}
              >
                <AutocompleteInput
                  id="ingredient-name"
                  placeholder="예: 두부"
                  autoComplete="off"
                  aria-invalid={!!errors.name || undefined}
                />
                <AutocompleteContent>
                  <AutocompleteList>
                    {(item: string) => (
                      <AutocompleteItem key={item} value={item}>
                        {item}
                      </AutocompleteItem>
                    )}
                  </AutocompleteList>
                </AutocompleteContent>
              </Autocomplete>
              <FieldError>{errors.name}</FieldError>
            </Field>
            <Field data-invalid={!!errors.expiresOn || undefined}>
              <FieldLabel htmlFor="ingredient-expires-on">유통기한</FieldLabel>
              <Input
                id="ingredient-expires-on"
                type="date"
                value={expiresOn}
                onChange={(event) => {
                  setExpiresOn(event.target.value);
                  setDuplicate(null);
                }}
                aria-invalid={!!errors.expiresOn || undefined}
              />
              <FieldError>{errors.expiresOn}</FieldError>
            </Field>
            {duplicate ? (
              <Alert>
                <TriangleAlertIcon />
                <AlertTitle>{duplicate.name}는 이미 냉장고에 있어요</AlertTitle>
                <AlertDescription>
                  <p>새로 산 게 맞다면 그대로 등록하세요.</p>
                  <div className="mt-2 flex gap-2">
                    <Button type="button" size="sm" onClick={() => save(duplicate)}>
                      그래도 등록
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setDuplicate(null)}
                    >
                      취소
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            ) : (
              <Button type="submit" size="lg">
                등록
              </Button>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

const EXPIRY_BADGE = {
  expired: { label: "지남", variant: "destructive" },
  soon: { label: "임박", variant: "default" },
} as const;

function describeExpiry(expiresOn: IsoDate, today: IsoDate): string {
  const left = daysBetween(today, expiresOn);
  const date = `${formatMonthDay(expiresOn)}까지`;
  if (left < 0) return `${date} · ${-left}일 지남`;
  if (left === 0) return `${date} · 오늘까지`;
  return `${date} · ${left}일 남음`;
}

function InventoryList({
  items,
  discarded,
}: {
  items: InventoryItem[];
  discarded: number;
}) {
  const today = todayIso();

  return (
    <section className="flex flex-col gap-3" aria-labelledby="inventory-heading">
      <h2 id="inventory-heading" className="font-heading text-lg font-semibold">
        냉장고 재료 {items.length}개
      </h2>
      {items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <RefrigeratorIcon />
            </EmptyMedia>
            <EmptyTitle>냉장고가 비어 있어요</EmptyTitle>
            <EmptyDescription>
              장 본 재료를 유통기한과 함께 등록해 보세요.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup aria-label="냉장고 재료" className="gap-2">
          {items.map((item) => {
            const status = expiryStatus(item.expiresOn, today);
            const badge = status === "ok" ? null : EXPIRY_BADGE[status];
            return (
              <Item
                key={item.id}
                role="listitem"
                variant="outline"
                size="sm"
                data-name={item.name}
                data-expiry={status}
              >
                <ItemContent>
                  <ItemTitle>
                    {item.name}
                    {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
                  </ItemTitle>
                  <ItemDescription>
                    {describeExpiry(item.expiresOn, today)}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${item.name} 다 씀`}
                    onClick={() =>
                      updateRefood((state) => markUsedUp(state, item.id, todayIso()))
                    }
                  >
                    다 씀
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`${item.name} 버림`}
                    onClick={() =>
                      updateRefood((state) =>
                        discardIngredient(state, item.id, todayIso())
                      )
                    }
                  >
                    버림
                  </Button>
                  <ConfirmDelete
                    trigger={
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`${item.name} 삭제`}
                      />
                    }
                    title={`${item.name}을(를) 삭제할까요?`}
                    description="잘못 등록한 재료를 지울 때 써요. 버린 기록과 장보기에 남지 않고 되돌릴 수 없어요. 실제로 버렸다면 버림을 눌러 주세요."
                    onConfirm={() =>
                      updateRefood((state) => deleteIngredient(state, item.id))
                    }
                  >
                    <Trash2Icon />
                  </ConfirmDelete>
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {discarded > 0 && `지금까지 버린 재료 ${discarded}개`}
        </p>
        <div className="flex flex-wrap justify-end">
          <Link
            href="/discarded?tab=used"
            className={buttonVariants({ variant: "link", size: "sm" })}
          >
            다 쓴 재료 보기
          </Link>
          <Link href="/discarded" className={buttonVariants({ variant: "link", size: "sm" })}>
            버린 재료 보기
          </Link>
        </div>
      </div>
    </section>
  );
}
