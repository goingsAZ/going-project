"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDaysIcon, PlusIcon } from "lucide-react";
import { ko } from "react-day-picker/locale";

import { MemberReactions } from "@/components/refood/member-reactions";
import { ScreenHeader, ScreenSkeleton } from "@/components/refood/screen";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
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
import {
  formatMonthDay,
  fromIsoDate,
  isIsoDate,
  toIsoDate,
  todayIso,
  type IsoDate,
} from "@/lib/refood/date";
import { mealsOn, type RefoodState } from "@/lib/refood/state";
import { useRefood } from "@/lib/refood/store";

export function CalendarScreen({ initialDate }: { initialDate?: string }) {
  const state = useRefood();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="식사 달력" description="점이 찍힌 날에 식사 기록이 있어요." />
      {state === null ? (
        <ScreenSkeleton />
      ) : (
        <MealCalendar
          state={state}
          initialDate={isIsoDate(initialDate) ? initialDate : undefined}
        />
      )}
    </div>
  );
}

function MealCalendar({
  state,
  initialDate,
}: {
  state: RefoodState;
  initialDate?: IsoDate;
}) {
  const [selected, setSelected] = useState<IsoDate>(() => initialDate ?? todayIso());
  const recordedDays = [...new Set(state.meals.map((meal) => meal.date))].map(fromIsoDate);
  const meals = mealsOn(state, selected);

  return (
    <>
      <Card>
        <CardContent className="flex justify-center">
          <Calendar
            mode="single"
            required
            locale={ko}
            selected={fromIsoDate(selected)}
            onSelect={(date: Date) => setSelected(toIsoDate(date))}
            defaultMonth={fromIsoDate(selected)}
            modifiers={{ recorded: recordedDays }}
            labels={{
              labelDayButton: (date, modifiers) =>
                `${formatMonthDay(toIsoDate(date))}${modifiers.recorded ? ", 식사 기록 있음" : ""}`,
            }}
            components={{
              DayButton: ({ children, ...props }) => (
                <CalendarDayButton locale={ko} {...props}>
                  {children}
                  {props.modifiers.recorded && (
                    <span aria-hidden className="size-1 rounded-full bg-current" />
                  )}
                </CalendarDayButton>
              ),
            }}
            className="[--cell-size:--spacing(10)]"
          />
        </CardContent>
      </Card>

      <section className="flex flex-col gap-3" aria-labelledby="day-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="day-heading" className="font-heading text-lg font-semibold">
            {formatMonthDay(selected)} 식사
          </h2>
          <Link href={`/record?date=${selected}`} className={buttonVariants({ size: "sm" })}>
            <PlusIcon data-icon="inline-start" />
            식사 기록 추가
          </Link>
        </div>
        {meals.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarDaysIcon />
              </EmptyMedia>
              <EmptyTitle>이날은 식사 기록이 없어요</EmptyTitle>
              <EmptyDescription>
                위의 식사 기록 추가를 누르거나, 추천 메뉴에서 골라 남겨 보세요.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link href="/recommend" className={buttonVariants({ variant: "outline" })}>
                추천 메뉴 보기
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          meals.map((meal) => (
            <Card key={meal.id} role="article" aria-labelledby={`meal-${meal.id}`}>
              <CardHeader>
                <CardTitle id={`meal-${meal.id}`}>{meal.recipeName}</CardTitle>
                {meal.mealType && (
                  <CardAction>
                    <Badge variant="secondary">{meal.mealType}</Badge>
                  </CardAction>
                )}
                {meal.comment && (
                  <CardDescription className="whitespace-pre-line">
                    {meal.comment}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <MemberReactions reactions={meal.reactions} />
              </CardContent>
            </Card>
          ))
        )}
      </section>
    </>
  );
}
