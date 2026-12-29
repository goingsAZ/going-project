"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { ScreenHeader, ScreenSkeleton } from "@/components/refood/screen";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/ui/autocomplete";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { isIsoDate, todayIso, type IsoDate } from "@/lib/refood/date";
import { allRecipes, findRecipe, type Recipe } from "@/lib/refood/recipes";
import {
  currentMembers,
  familyMembers,
  hasIngredient,
  MEAL_TYPES,
  noReactions,
  normalizeName,
  recordMeal,
  updateMeal,
  type MealRecord,
  type MealType,
  type Reaction,
  type RefoodState,
} from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

const REACTION_OPTIONS: { value: Reaction; label: string }[] = [
  { value: "liked", label: "잘 먹음" },
  { value: "disliked", label: "싫어함" },
  { value: "none", label: "표시 안 함" },
];

/**
 * Records one new meal. With `recipeId` the menu is that recipe (coming from a
 * recommendation); without it the menu is picked or typed here.
 */
export function RecordScreen({
  recipeId,
  initialDate,
}: {
  recipeId?: string;
  initialDate?: string;
}) {
  const state = useRefood();
  const recipe =
    recipeId === undefined
      ? undefined
      : findRecipe(recipeId, state?.customRecipes, state?.deletedRecipeIds);

  // The account's own recipes are known only once its data has loaded.
  if (state === null) {
    return (
      <div className="flex flex-col gap-6">
        <ScreenHeader title="식사 기록" description="불러오는 중이에요." />
        <ScreenSkeleton />
      </div>
    );
  }
  if (recipeId !== undefined && !recipe) {
    return <ScreenHeader title="식사 기록" description="찾을 수 없는 메뉴예요." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title={recipe ? `${recipe.name} 기록` : "식사 기록"}
        description="먹은 날과 식구 반응을 남기고, 다 쓴 재료를 체크하세요."
      />
      <RecordForm
        fixedRecipe={recipe}
        initialDate={isIsoDate(initialDate) ? initialDate : undefined}
        state={state}
      />
    </div>
  );
}

export function EditRecordScreen({ mealId }: { mealId: string }) {
  const state = useRefood();
  const meal = state?.meals.find((other) => other.id === mealId);

  if (state === null) {
    return (
      <div className="flex flex-col gap-6">
        <ScreenHeader title="식사 기록 수정" description="불러오는 중이에요." />
        <ScreenSkeleton />
      </div>
    );
  }
  if (!meal) {
    return <ScreenHeader title="식사 기록 수정" description="찾을 수 없는 기록이에요." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="식사 기록 수정"
        description="남긴 내용을 고치고, 빠뜨린 다 쓴 재료를 체크하세요."
      />
      <RecordForm key={meal.id} meal={meal} state={state} />
    </div>
  );
}

/** A new meal, or with `meal` the saved record being edited. */
function RecordForm({
  fixedRecipe,
  initialDate,
  meal,
  state,
}: {
  fixedRecipe?: Recipe;
  initialDate?: IsoDate;
  meal?: MealRecord;
  state: RefoodState;
}) {
  const router = useRouter();
  const [date, setDate] = useState(() => meal?.date ?? initialDate ?? todayIso());
  // Records from before meal types existed stay without one unless picked.
  const [mealType, setMealType] = useState<MealType | undefined>(() =>
    meal ? meal.mealType : "저녁"
  );
  const [menu, setMenu] = useState(meal?.recipeName ?? "");
  const [comment, setComment] = useState(meal?.comment ?? "");
  // A removed member stays editable on a record that holds their reaction.
  const members = meal
    ? familyMembers(state).filter(
        (member) => !member.removed || (meal.reactions[member.id] ?? "none") !== "none"
      )
    : currentMembers(state);
  const [reactions, setReactions] = useState(() => ({
    ...noReactions(members),
    ...meal?.reactions,
  }));
  /** Ingredients checked now; the ones `meal` already saved are not in here. */
  const [usedUp, setUsedUp] = useState<string[]>([]);
  const [dateError, setDateError] = useState(false);
  const [menuError, setMenuError] = useState(false);
  const saved = useRef(false);

  // The account's own recipes come last, so they win over a bundled namesake.
  const recipes = fixedRecipe
    ? []
    : allRecipes(state.customRecipes, state.deletedRecipeIds);
  // An unchanged menu keeps the record's recipe link, even a deleted one.
  const keptMenu = meal && normalizeName(menu) === meal.recipeName ? meal : undefined;
  const recipe =
    fixedRecipe ??
    (keptMenu?.recipeId
      ? recipes.find((item) => item.id === keptMenu.recipeId)
      : recipes.findLast((item) => item.name === normalizeName(menu)));
  const menuNames = [...new Set(recipes.map((item) => item.name))];
  const savedUsedUp = meal?.usedUp ?? [];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const recipeName = keptMenu?.recipeName ?? recipe?.name ?? normalizeName(menu);
    setDateError(!date);
    setMenuError(!recipeName);
    if (!date || !recipeName) return;
    // A double tap must not record the same meal twice before navigation.
    if (saved.current) return;
    saved.current = true;
    const input = {
      date,
      mealType,
      recipeId: keptMenu ? keptMenu.recipeId : recipe?.id,
      recipeName,
      comment: comment.trim(),
      reactions,
      usedUp,
    };
    let gone = false;
    const done = await updateRefood((current) => {
      if (!meal) return recordMeal(current, input, todayIso());
      gone = !current.meals.some((other) => other.id === meal.id);
      return updateMeal(current, meal.id, input, todayIso());
    });
    // Not saved: stay on the form so the record can be sent again. A record
    // deleted elsewhere leaves the screen saying it cannot be found.
    if (!done || gone) {
      saved.current = false;
      return;
    }
    router.push(`/calendar?date=${date}`);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <Card>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={dateError || undefined}>
                <FieldLabel htmlFor="meal-date">날짜</FieldLabel>
                <Input
                  id="meal-date"
                  type="date"
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setDateError(false);
                  }}
                  aria-invalid={dateError || undefined}
                />
                {dateError && <FieldError>날짜를 골라 주세요.</FieldError>}
              </Field>
              <Field>
                <FieldLabel>식사 종류</FieldLabel>
                <ToggleGroup
                  aria-label="식사 종류"
                  variant="choice"
                  size="sm"
                  spacing={1}
                  value={mealType ? [mealType] : []}
                  onValueChange={(value) => {
                    // Tapping the pressed option again keeps it selected.
                    if (value.length > 0) setMealType(value[0] as MealType);
                  }}
                >
                  {MEAL_TYPES.map((option) => (
                    <ToggleGroupItem key={option} value={option}>
                      {option}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
              {!fixedRecipe && (
                <Field data-invalid={menuError || undefined}>
                  <FieldLabel htmlFor="meal-menu">메뉴</FieldLabel>
                  <Autocomplete
                    items={menuNames}
                    limit={20}
                    value={menu}
                    onValueChange={(value) => {
                      setMenu(value);
                      setMenuError(false);
                      // The checked ingredients belonged to the previous menu.
                      setUsedUp([]);
                    }}
                  >
                    <AutocompleteInput
                      id="meal-menu"
                      placeholder="예: 계란찜"
                      autoComplete="off"
                      aria-invalid={menuError || undefined}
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
                  <FieldDescription>
                    목록에서 고르거나 직접 적어요. 직접 적은 메뉴는 기록에만 남아요.
                  </FieldDescription>
                  {menuError && <FieldError>메뉴를 고르거나 적어 주세요.</FieldError>}
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="meal-comment">코멘트</FieldLabel>
                <Textarea
                  id="meal-comment"
                  placeholder="예: 간이 조금 셌다"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <FieldSet>
              <FieldLegend>식구 반응</FieldLegend>
              {members.length === 0 ? (
                <FieldDescription>
                  식구를 추가하면 누가 잘 먹었는지 남길 수 있어요.{" "}
                  <Link href="/settings">설정에서 식구 추가</Link>
                </FieldDescription>
              ) : (
                <FieldGroup className="gap-4">
                  {members.map((member) => (
                    <Field key={member.id} orientation="horizontal">
                      <FieldLabel className="w-16 shrink-0 break-keep">{member.name}</FieldLabel>
                      <ToggleGroup
                        aria-label={`${member.name} 반응`}
                        variant="choice"
                        size="sm"
                        spacing={1}
                        value={[reactions[member.id] ?? "none"]}
                        onValueChange={(value) => {
                          // Tapping the pressed option again keeps it selected.
                          if (value.length === 0) return;
                          setReactions((current) => ({
                            ...current,
                            [member.id]: value[0] as Reaction,
                          }));
                        }}
                      >
                        {REACTION_OPTIONS.map((option) => (
                          <ToggleGroupItem key={option.value} value={option.value}>
                            {option.label}
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </Field>
                  ))}
                </FieldGroup>
              )}
            </FieldSet>
          </CardContent>
        </Card>

        {recipe && (
          <Card>
            <CardContent>
              <FieldSet>
                <FieldLegend>다 쓴 재료</FieldLegend>
                <FieldDescription>
                  {meal
                    ? "새로 체크한 재료는 냉장고에서 빠지고 장보기 목록에 들어가요. 저장한 체크는 해제할 수 없어요."
                    : "체크한 재료는 냉장고에서 빠지고 장보기 목록에 들어가요."}
                </FieldDescription>
                <FieldGroup className="gap-3">
                  {recipe.ingredients.map((ingredient) => {
                    const id = `used-${ingredient.name}`;
                    const locked = savedUsedUp.includes(ingredient.name);
                    const note = locked
                      ? "저장됨"
                      : ingredient.basic
                        ? "기본양념"
                        : hasIngredient(state, ingredient.name)
                          ? null
                          : "냉장고에 없음";
                    return (
                      <Field
                        key={ingredient.name}
                        orientation="horizontal"
                        data-disabled={locked || undefined}
                      >
                        <Checkbox
                          id={id}
                          disabled={locked}
                          checked={locked || usedUp.includes(ingredient.name)}
                          onCheckedChange={(checked) =>
                            setUsedUp((current) =>
                              checked
                                ? [...current, ingredient.name]
                                : current.filter((name) => name !== ingredient.name)
                            )
                          }
                        />
                        <FieldLabel htmlFor={id} className="font-normal">
                          {ingredient.name}
                          {note && (
                            <span className="text-muted-foreground">· {note}</span>
                          )}
                        </FieldLabel>
                      </Field>
                    );
                  })}
                </FieldGroup>
              </FieldSet>
            </CardContent>
          </Card>
        )}

        <Button type="submit" size="lg">
          기록 저장
        </Button>
      </FieldGroup>
    </form>
  );
}
