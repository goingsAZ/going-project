"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { ScreenSkeleton } from "@/components/refood/screen";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  importDeviceRecords,
  loadRefood,
  skipImport,
  useRefoodView,
} from "@/lib/refood/store";

/**
 * Opens a screen once the signed-in account's data is readable. While the
 * account has no data yet and this device holds earlier records, it asks
 * once whether to bring them over.
 */
export function RefoodGate({ children }: { children: ReactNode }) {
  const { status, saveError } = useRefoodView();

  useEffect(() => {
    void loadRefood();
  }, []);

  if (status.kind === "loading") return <ScreenSkeleton />;

  if (status.kind === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>{status.message}</AlertTitle>
        <AlertDescription className="flex gap-2 pt-2">
          <Button size="sm" variant="outline" onClick={() => void loadRefood()}>
            다시 시도
          </Button>
          <Link
            href="/auth/login"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            로그인
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  if (status.kind === "needs-import") {
    return <ImportChoice saveError={saveError} />;
  }

  return (
    <>
      {saveError && (
        <Alert variant="destructive" role="alert" className="mb-4">
          <AlertTitle>{saveError}</AlertTitle>
        </Alert>
      )}
      {children}
    </>
  );
}

function ImportChoice({ saveError }: { saveError: string | null }) {
  const [busy, setBusy] = useState(false);

  async function choose(action: () => Promise<boolean>) {
    setBusy(true);
    await action();
    setBusy(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>이 기기의 기록을 가져올까요?</CardTitle>
        <CardDescription>
          이 기기에 저장된 재고와 식사 기록이 있어요. 가져오면 계정에 저장되어 다른
          기기에서도 보여요. 가져오지 않으면 계정은 빈 상태로 시작하고, 이 질문은 다시
          나오지 않아요.
        </CardDescription>
      </CardHeader>
      {saveError && (
        <CardContent>
          <Alert variant="destructive" role="alert">
            <AlertTitle>{saveError}</AlertTitle>
          </Alert>
        </CardContent>
      )}
      <CardFooter className="gap-2">
        <Button disabled={busy} onClick={() => void choose(importDeviceRecords)}>
          가져오기
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void choose(skipImport)}>
          가져오지 않기
        </Button>
      </CardFooter>
    </Card>
  );
}
