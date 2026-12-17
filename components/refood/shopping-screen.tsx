"use client";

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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { removeShoppingItem } from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

export function ShoppingScreen() {
  const state = useRefood();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="장보기"
        description="다 쓴 재료가 자동으로 모여요. 산 건 지우세요."
      />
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
              냉장고나 식사 기록에서 다 쓴 재료가 여기에 들어와요.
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
