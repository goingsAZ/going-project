"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PlusIcon, XIcon } from "lucide-react";

import { ScreenHeader, ScreenSkeleton } from "@/components/refood/screen";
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
import { INGREDIENT_SUGGESTIONS } from "@/lib/refood/recipes";
import { addRecipe, normalizeName } from "@/lib/refood/state";
import { updateRefood, useRefood } from "@/lib/refood/store";

type IngredientRow = { key: number; name: string; basic: boolean };

type Errors = { name?: string; ingredients?: string };

export function RecipeFormScreen() {
  const state = useRefood();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="내 메뉴 추가"
        description="추천에 없는 메뉴를 직접 적어 두면, 재료가 맞을 때 다른 메뉴와 함께 추천돼요."
      />
      {state === null ? <ScreenSkeleton /> : <RecipeForm />}
    </div>
  );
}

function RecipeForm() {
  const router = useRouter();
  const nextKey = useRef(1);
  const [name, setName] = useState("");
  const [spicy, setSpicy] = useState(false);
  const [rows, setRows] = useState<IngredientRow[]>([
    { key: 0, name: "", basic: false },
  ]);
  const [steps, setSteps] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const saving = useRef(false);

  function updateRow(key: number, change: Partial<IngredientRow>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...change } : row))
    );
    setErrors((current) => ({ ...current, ingredients: undefined }));
  }

  function addRow() {
    setRows((current) => [
      ...current,
      { key: nextKey.current++, name: "", basic: false },
    ]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const filled = rows.filter((row) => normalizeName(row.name));
    const nextErrors: Errors = {
      name: normalizeName(name) ? undefined : "메뉴 이름을 입력해 주세요.",
      ingredients: filled.some((row) => !row.basic)
        ? undefined
        : "기본양념이 아닌 재료를 하나 이상 적어 주세요.",
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.ingredients) return;

    // A double tap must not add the same recipe twice before navigation.
    if (saving.current) return;
    saving.current = true;
    const saved = await updateRefood((current) =>
      addRecipe(current, {
        name,
        spicy,
        ingredients: filled.map(({ name, basic }) => ({ name, basic })),
        steps: steps.split("\n"),
      })
    );
    if (!saved) {
      // Not saved: stay on the form so it can be sent again.
      saving.current = false;
      return;
    }
    router.push("/recommend");
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <Card>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={!!errors.name || undefined}>
                <FieldLabel htmlFor="recipe-name">메뉴 이름</FieldLabel>
                <Input
                  id="recipe-name"
                  placeholder="예: 두부김치"
                  autoComplete="off"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setErrors((current) => ({ ...current, name: undefined }));
                  }}
                  aria-invalid={!!errors.name || undefined}
                />
                <FieldError>{errors.name}</FieldError>
              </Field>
              <Field orientation="horizontal">
                <Checkbox
                  id="recipe-spicy"
                  checked={spicy}
                  onCheckedChange={(checked) => setSpicy(checked === true)}
                />
                <FieldLabel htmlFor="recipe-spicy" className="font-normal">
                  매운 메뉴예요
                </FieldLabel>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <FieldSet data-invalid={!!errors.ingredients || undefined}>
              <FieldLegend>필요한 재료</FieldLegend>
              <FieldDescription>
                재료 이름은 냉장고에 등록한 이름과 같아야 추천에 잡혀요. 소금, 간장처럼
                집에 늘 있는 재료는 기본양념으로 체크하세요.
              </FieldDescription>
              <datalist id="ingredient-suggestions">
                {INGREDIENT_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              <FieldGroup className="gap-3">
                {rows.map((row, index) => (
                  <div key={row.key} className="flex items-center gap-2">
                    <Input
                      aria-label={`재료 ${index + 1} 이름`}
                      list="ingredient-suggestions"
                      placeholder="예: 두부"
                      autoComplete="off"
                      value={row.name}
                      onChange={(event) =>
                        updateRow(row.key, { name: event.target.value })
                      }
                    />
                    <label className="flex shrink-0 items-center gap-1.5 text-sm">
                      <Checkbox
                        aria-label={`재료 ${index + 1} 기본양념`}
                        checked={row.basic}
                        onCheckedChange={(checked) =>
                          updateRow(row.key, { basic: checked === true })
                        }
                      />
                      기본양념
                    </label>
                    {rows.length > 1 && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`재료 ${index + 1} 삭제`}
                        onClick={() =>
                          setRows((current) =>
                            current.filter((other) => other.key !== row.key)
                          )
                        }
                      >
                        <XIcon />
                      </Button>
                    )}
                  </div>
                ))}
              </FieldGroup>
              <FieldError>{errors.ingredients}</FieldError>
              <Button type="button" variant="outline" size="sm" onClick={addRow}>
                <PlusIcon data-icon="inline-start" />
                재료 추가
              </Button>
            </FieldSet>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Field>
              <FieldLabel htmlFor="recipe-steps">조리 순서</FieldLabel>
              <FieldDescription>
                한 줄에 한 단계씩 적어요. 비워 둬도 돼요.
              </FieldDescription>
              <Textarea
                id="recipe-steps"
                rows={5}
                value={steps}
                onChange={(event) => setSteps(event.target.value)}
              />
            </Field>
          </CardContent>
        </Card>

        <Button type="submit" size="lg">
          메뉴 저장
        </Button>
      </FieldGroup>
    </form>
  );
}
