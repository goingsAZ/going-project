"use client";

import { useState } from "react";
import { CircleCheckIcon, Trash2Icon } from "lucide-react";

import { ConfirmDelete } from "@/components/refood/confirm-delete";
import { ScreenHeader, ScreenSkeleton } from "@/components/refood/screen";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addDays, formatMonthDay, todayIso } from "@/lib/refood/date";
import {
  disposalsBetween,
  removeDisposal,
  type Disposal,
  type RefoodState,
} from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

/** The default period, counting today. */
const DEFAULT_DAYS = 30;

export type DiscardedTab = "discarded" | "used";

export function DiscardedScreen({
  initialTab = "discarded",
}: {
  initialTab?: DiscardedTab;
}) {
  const state = useRefood();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="다 쓴 재료와 버린 재료"
        description="기간 안에 무엇을 다 쓰고 버렸는지 봐요."
      />
      {state === null ? (
        <ScreenSkeleton />
      ) : (
        <Records state={state} initialTab={initialTab} />
      )}
    </div>
  );
}

function Records({
  state,
  initialTab,
}: {
  state: RefoodState;
  initialTab: DiscardedTab;
}) {
  const [from, setFrom] = useState(() => addDays(todayIso(), 1 - DEFAULT_DAYS));
  const [to, setTo] = useState(todayIso);
  const reversed = !!from && !!to && from > to;

  return (
    <Tabs defaultValue={initialTab} className="gap-6">
      <TabsList className="w-full">
        <TabsTrigger value="discarded">버린 재료</TabsTrigger>
        <TabsTrigger value="used">다 쓴 재료</TabsTrigger>
      </TabsList>

      <FieldGroup className="gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field data-invalid={reversed || undefined}>
            <FieldLabel htmlFor="discarded-from">시작일</FieldLabel>
            <Input
              id="discarded-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              aria-invalid={reversed || undefined}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="discarded-to">끝일</FieldLabel>
            <Input
              id="discarded-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </Field>
        </div>
        {reversed && <FieldError>시작일이 끝일보다 늦어요.</FieldError>}
      </FieldGroup>

      {(["discarded", "used"] as const).map((kind) => (
        <TabsContent key={kind} value={kind} className="flex flex-col gap-3">
          {!reversed && <DisposalList state={state} kind={kind} from={from} to={to} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}

const COPY = {
  discarded: {
    done: "버렸어요",
    dates: "버린 날짜",
    emptyTitle: "이 기간에 버린 재료가 없어요",
    emptyDescription: "냉장고에서 버림을 누르면 여기에 기록돼요.",
    Icon: Trash2Icon,
  },
  used: {
    done: "다 썼어요",
    dates: "다 쓴 날짜",
    emptyTitle: "이 기간에 다 쓴 재료가 없어요",
    emptyDescription:
      "냉장고에서 다 씀을 누르거나 식사 기록에서 다 쓴 재료를 체크하면 여기에 기록돼요.",
    Icon: CircleCheckIcon,
  },
} satisfies Record<Disposal["kind"], unknown>;

function DisposalList({
  state,
  kind,
  from,
  to,
}: {
  state: RefoodState;
  kind: Disposal["kind"];
  from: string;
  to: string;
}) {
  const copy = COPY[kind];
  const groups = disposalsBetween(state, kind, from, to);
  const total = groups.reduce((sum, group) => sum + group.records.length, 0);

  if (groups.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <copy.Icon />
          </EmptyMedia>
          <EmptyTitle>{copy.emptyTitle}</EmptyTitle>
          <EmptyDescription>{copy.emptyDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby={`${kind}-total`}>
      <h2 id={`${kind}-total`} className="font-heading text-lg font-semibold">
        모두 {total}번 {copy.done}
      </h2>
      <Accordion multiple>
        {groups.map((group) => (
          <AccordionItem key={group.name} value={group.name}>
            <AccordionTrigger>
              {group.name}
              <Badge variant="secondary">{group.records.length}번</Badge>
            </AccordionTrigger>
            <AccordionContent>
              <ItemGroup aria-label={`${group.name} ${copy.dates}`} className="gap-2">
                {group.records.map((record) => {
                  const day = formatMonthDay(record.on);
                  return (
                    <Item key={record.id} role="listitem" variant="outline" size="sm">
                      <ItemContent>
                        <ItemTitle>{day}</ItemTitle>
                      </ItemContent>
                      {kind === "discarded" && (
                        <ItemActions>
                          <ConfirmDelete
                            trigger={
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label={`${day} ${group.name} 버린 기록 삭제`}
                              />
                            }
                            title="버린 기록을 삭제할까요?"
                            description={`${day}에 ${group.name}을(를) 버린 기록 한 건이 사라져요. 되돌릴 수 없어요.`}
                            onConfirm={() =>
                              updateRefood((current) => removeDisposal(current, record.id))
                            }
                          >
                            <Trash2Icon />
                          </ConfirmDelete>
                        </ItemActions>
                      )}
                    </Item>
                  );
                })}
              </ItemGroup>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
