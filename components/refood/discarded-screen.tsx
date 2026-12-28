"use client";

import { useState } from "react";
import { Trash2Icon } from "lucide-react";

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
import { addDays, formatMonthDay, todayIso } from "@/lib/refood/date";
import { discardsBetween, removeDisposal, type RefoodState } from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

/** The default period, counting today. */
const DEFAULT_DAYS = 30;

export function DiscardedScreen() {
  const state = useRefood();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title="버린 재료" description="기간 안에 무엇을 몇 번 버렸는지 봐요." />
      {state === null ? <ScreenSkeleton /> : <Discards state={state} />}
    </div>
  );
}

function Discards({ state }: { state: RefoodState }) {
  const [from, setFrom] = useState(() => addDays(todayIso(), 1 - DEFAULT_DAYS));
  const [to, setTo] = useState(todayIso);
  const reversed = !!from && !!to && from > to;
  const groups = reversed ? [] : discardsBetween(state, from, to);
  const total = groups.reduce((sum, group) => sum + group.records.length, 0);

  return (
    <>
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

      {reversed ? null : groups.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Trash2Icon />
            </EmptyMedia>
            <EmptyTitle>이 기간에 버린 재료가 없어요</EmptyTitle>
            <EmptyDescription>
              냉장고에서 버림을 누르면 여기에 기록돼요.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <section className="flex flex-col gap-3" aria-labelledby="discarded-total">
          <h2 id="discarded-total" className="font-heading text-lg font-semibold">
            모두 {total}번 버렸어요
          </h2>
          <Accordion multiple>
            {groups.map((group) => (
              <AccordionItem key={group.name} value={group.name}>
                <AccordionTrigger>
                  {group.name}
                  <Badge variant="secondary">{group.records.length}번</Badge>
                </AccordionTrigger>
                <AccordionContent>
                  <ItemGroup aria-label={`${group.name} 버린 날짜`} className="gap-2">
                    {group.records.map((record) => {
                      const day = formatMonthDay(record.on);
                      return (
                        <Item key={record.id} role="listitem" variant="outline" size="sm">
                          <ItemContent>
                            <ItemTitle>{day}</ItemTitle>
                          </ItemContent>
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
                        </Item>
                      );
                    })}
                  </ItemGroup>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      )}
    </>
  );
}
