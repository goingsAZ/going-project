"use client";

import { useRef, useState, type FormEvent } from "react";
import { ShoppingBasketIcon, XIcon } from "lucide-react";

import { ScreenHeader, ScreenSkeleton } from "@/components/refood/screen";
import { Button } from "@/components/ui/button";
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
import { todayIso } from "@/lib/refood/date";
import {
  addShoppingItem,
  normalizeName,
  removeShoppingItem,
} from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

export function ShoppingScreen() {
  const state = useRefood();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="장보기"
        description="다 쓴 재료가 자동으로 모여요. 직접 추가하고, 산 건 지우세요."
      />
      {state !== null && <AddForm />}
      {state === null ? (
        <ScreenSkeleton />
      ) : state.shopping.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBasketIcon />
            </EmptyMedia>
            <EmptyTitle>장볼 재료가 없어요</EmptyTitle>
            <EmptyDescription>
              직접 추가하거나, 냉장고와 식사 기록에서 다 썼다고 표시하면 들어와요.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup aria-label="장보기 목록" className="gap-2">
          {state.shopping.map((item) => (
            <Item key={item.id} role="listitem" variant="outline" size="sm">
              <ItemContent>
                <ItemTitle>{item.name}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`${item.name} 지우기`}
                  onClick={() =>
                    updateRefood((current) => removeShoppingItem(current, item.id))
                  }
                >
                  <XIcon />
                </Button>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </div>
  );
}

function AddForm() {
  const [name, setName] = useState("");
  const [error, setError] = useState(false);
  const saving = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!normalizeName(name)) {
      setError(true);
      return;
    }
    // A double tap must not add the item twice while saving.
    if (saving.current) return;
    saving.current = true;
    // Keep what was typed when saving fails, so it can be tried again.
    const saved = await updateRefood((state) =>
      addShoppingItem(state, name, todayIso())
    );
    saving.current = false;
    if (saved) setName("");
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Field data-invalid={error || undefined}>
        <FieldLabel htmlFor="shopping-name">재료 이름</FieldLabel>
        <div className="flex gap-2">
          <Input
            id="shopping-name"
            placeholder="예: 우유"
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(false);
            }}
            aria-invalid={error || undefined}
          />
          <Button type="submit">추가</Button>
        </div>
        {error && <FieldError>재료 이름을 입력해 주세요.</FieldError>}
      </Field>
    </form>
  );
}
