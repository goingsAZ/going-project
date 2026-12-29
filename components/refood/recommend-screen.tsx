"use client";

import Link from "next/link";
import { useState } from "react";
import { ChefHatIcon, FlameIcon, NotebookPenIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { ConfirmDelete } from "@/components/refood/confirm-delete";
import { MemberReactions } from "@/components/refood/member-reactions";
import { ScreenHeader, ScreenSkeleton } from "@/components/refood/screen";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { daysBetween, formatMonthDay, todayIso } from "@/lib/refood/date";
import { recommend, type Recommendation } from "@/lib/refood/recommend";
import { allRecipes } from "@/lib/refood/recipes";
import { deleteRecipe, familyMembers, type FamilyMember } from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

const PAGE_SIZE = 10;

export function RecommendScreen() {
  const state = useRefood();
  const [shown, setShown] = useState(PAGE_SIZE);
  const recommendations = state
    ? recommend(state, allRecipes(state.customRecipes, state.deletedRecipeIds))
    : [];

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="오늘 뭐 먹지"
        description="지금 냉장고 재료로 만들 수 있는 메뉴예요. 유통기한이 급한 재료를 쓰는 메뉴가 먼저 나와요."
      />
      {state === null ? (
        <ScreenSkeleton />
      ) : recommendations.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ChefHatIcon />
            </EmptyMedia>
            <EmptyTitle>지금 재료로 만들 수 있는 메뉴가 없어요</EmptyTitle>
            <EmptyDescription>
              냉장고에 재료를 더 등록하면 만들 수 있는 메뉴를 찾아 드려요.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants()}>
              재료 등록하러 가기
            </Link>
            <Link href="/recipes/new" className={buttonVariants({ variant: "outline" })}>
              <PlusIcon data-icon="inline-start" />
              내 메뉴 직접 추가
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <ul aria-label="추천 메뉴" className="flex flex-col gap-4">
            {recommendations.slice(0, shown).map((item) => (
              <li key={item.recipe.id}>
                <RecommendationCard item={item} members={familyMembers(state)} />
              </li>
            ))}
          </ul>
          {recommendations.length > shown && (
            <Button
              variant="outline"
              onClick={() => setShown((count) => count + PAGE_SIZE)}
            >
              추천 메뉴 더 보기 ({recommendations.length - shown}개 남음)
            </Button>
          )}
          <p className="text-center text-sm text-muted-foreground">
            원하는 메뉴가 없나요?{" "}
            <Link href="/recipes/new" className="font-medium underline">
              내 메뉴 직접 추가
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

function urgency(expiresOn: string) {
  const left = daysBetween(todayIso(), expiresOn);
  if (left < 0) return `유통기한이 ${-left}일 지난 재료가 있어요`;
  if (left === 0) return "오늘까지인 재료를 써요";
  return `${formatMonthDay(expiresOn)}까지인 재료를 써요`;
}

function RecommendationCard({
  item,
  members,
}: {
  item: Recommendation;
  members: FamilyMember[];
}) {
  const { recipe, lastMeal } = item;
  const headingId = `recipe-${recipe.id}`;

  return (
    <Card role="article" aria-labelledby={headingId}>
      <CardHeader>
        <CardTitle>
          <h3 id={headingId} className="flex items-center gap-2">
            {recipe.name}
            {recipe.spicy && (
              <Badge variant="destructive">
                <FlameIcon data-icon="inline-start" />
                매워요
              </Badge>
            )}
          </h3>
        </CardTitle>
        <CardDescription>{urgency(item.earliestExpiry)}</CardDescription>
        {recipe.source === "mfds" && (
          <p className="text-xs text-muted-foreground">
            출처: 식품의약품안전처 식품안전나라 조리식품의 레시피 DB
          </p>
        )}
        <CardAction>
          <ConfirmDelete
            trigger={
              <Button size="icon-sm" variant="ghost" aria-label={`${recipe.name} 삭제`} />
            }
            title={`${recipe.name} 메뉴를 삭제할까요?`}
            description="추천 메뉴에서 영구히 빠지고 되돌릴 수 없어요. 지난 식사 기록은 그대로 남아요."
            onConfirm={() => updateRefood((state) => deleteRecipe(state, recipe.id))}
          >
            <Trash2Icon />
          </ConfirmDelete>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {lastMeal && (
          <section
            role="group"
            aria-label="지난 반응"
            className="flex flex-col gap-1.5 rounded-2xl bg-muted/50 p-3"
          >
            <h4 className="text-xs font-medium text-muted-foreground">
              {formatMonthDay(lastMeal.date)}에 먹었을 때
            </h4>
            <MemberReactions members={members} reactions={lastMeal.reactions} />
          </section>
        )}
        <section className="flex flex-col gap-2">
          <h4 id={`${headingId}-ingredients`} className="text-sm font-medium">
            필요한 재료
          </h4>
          <ul
            aria-labelledby={`${headingId}-ingredients`}
            className="flex flex-wrap gap-1.5"
          >
            {recipe.ingredients.map((ingredient) => (
              <li key={ingredient.name}>
                <Badge variant={ingredient.basic ? "outline" : "secondary"}>
                  {ingredient.name}
                </Badge>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            테두리만 있는 재료는 집에 있다고 보는 기본양념이에요.
          </p>
        </section>
        <Separator />
        <section className="flex flex-col gap-2">
          <h4 id={`${headingId}-steps`} className="text-sm font-medium">
            조리 순서
          </h4>
          <ol
            aria-labelledby={`${headingId}-steps`}
            className="flex list-decimal flex-col gap-1.5 pl-5 text-sm"
          >
            {recipe.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      </CardContent>
      <CardFooter>
        <Link
          href={`/record/${recipe.id}`}
          className={buttonVariants({ className: "w-full" })}
        >
          <NotebookPenIcon data-icon="inline-start" />
          이걸로 식사 기록
        </Link>
      </CardFooter>
    </Card>
  );
}
