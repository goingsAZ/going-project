"use client";

import { useSyncExternalStore } from "react";

import {
  AlreadyExistsError,
  NotSignedInError,
  createSupabaseRepository,
  parseState,
  type RefoodRepository,
  type Snapshot,
} from "@/lib/refood/repository";
import { emptyState, type RefoodState } from "@/lib/refood/state";

/**
 * Where this device kept the app state before it moved to the account. It is
 * read once to offer the import and is never written or cleared afterwards.
 */
export const STORAGE_KEY = "refood:v1";

export type RefoodStatus =
  | { kind: "loading" }
  | { kind: "ready" }
  /** The account has no data yet but this device holds earlier records. */
  | { kind: "needs-import" }
  | { kind: "error"; message: string };

export type RefoodView = {
  status: RefoodStatus;
  /** Set once the account's data is readable; `null` before that. */
  state: RefoodState | null;
  /** Why the last change was not saved, until the next change succeeds. */
  saveError: string | null;
};

const SAVE_FAILED = "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
const LOAD_FAILED = "저장된 기록을 불러오지 못했어요.";
const SIGN_IN_NEEDED = "로그인이 필요해요.";
const MAX_CONFLICT_RETRIES = 3;

let repository: RefoodRepository | null = null;
let userId: string | null = null;
let snapshot: Snapshot | null = null;
let localState: RefoodState | null = null;
let view: RefoodView = { status: { kind: "loading" }, state: null, saveError: null };
// Writes run one after another so this tab never conflicts with itself.
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function emit(next: Partial<RefoodView>) {
  view = { ...view, ...next };
  listeners.forEach((listener) => listener());
}

function getRepository(): RefoodRepository {
  return (repository ??= createSupabaseRepository());
}

/** Swaps the storage backend and forgets everything loaded. Tests use this. */
export function configureRefood(next: RefoodRepository | null) {
  repository = next;
  forgetRefood();
}

/** Drops the loaded account data, e.g. on sign-out. */
export function forgetRefood() {
  userId = null;
  snapshot = null;
  localState = null;
  queue = Promise.resolve();
  emit({ status: { kind: "loading" }, state: null, saveError: null });
}

function readDeviceRecords(): RefoodState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = parseState(JSON.parse(raw));
    const hasRecords =
      state.inventory.length + state.disposals.length + state.shopping.length + state.meals.length > 0;
    return hasRecords ? state : null;
  } catch {
    return null;
  }
}

function describe(error: unknown): string {
  return error instanceof NotSignedInError ? SIGN_IN_NEEDED : LOAD_FAILED;
}

function show(next: Snapshot | null) {
  snapshot = next;
  emit({ status: { kind: "ready" }, state: next?.state ?? emptyState() });
}

/**
 * Loads the signed-in account's data. Called whenever a screen opens: the
 * first call (or a call after another account signed in) shows a loading
 * state, later calls refresh quietly so a change made on another device shows.
 */
export function loadRefood(): Promise<void> {
  const run = queue.then(load);
  queue = run.catch(() => undefined);
  return run;
}

async function load(): Promise<void> {
  const repo = getRepository();
  try {
    const id = await repo.userId();
    if (!id) throw new NotSignedInError();
    if (id !== userId) {
      forgetRefood();
      userId = id;
    }
    const saved = await repo.load();
    if (saved) {
      show(saved);
    } else if ((localState = readDeviceRecords())) {
      snapshot = null;
      emit({ status: { kind: "needs-import" }, state: null });
    } else {
      show(null);
    }
  } catch (error) {
    // A quiet refresh that fails keeps what is already on screen.
    if (view.status.kind !== "ready") {
      emit({ status: { kind: "error", message: describe(error) }, state: null });
    }
  }
}

/** Saves this device's earlier records to the account. Resolves `true` when saved. */
export async function importDeviceRecords(): Promise<boolean> {
  return await createFirst(localState ?? emptyState());
}

/** Starts the account empty and never offers the import again. */
export async function skipImport(): Promise<boolean> {
  return await createFirst(emptyState());
}

async function createFirst(state: RefoodState): Promise<boolean> {
  try {
    show(await getRepository().create(state));
    emit({ saveError: null });
    return true;
  } catch (error) {
    if (error instanceof AlreadyExistsError) {
      // Another device set the account up first; its data wins.
      await load();
      return true;
    }
    emit({ saveError: SAVE_FAILED });
    return false;
  }
}

/**
 * Applies `change` to the account's latest data and saves it. Resolves `true`
 * once saved. On failure nothing changes on screen and `saveError` is set.
 */
export function updateRefood(change: (state: RefoodState) => RefoodState): Promise<boolean> {
  const run = queue.then(() => write(change));
  queue = run.catch(() => undefined);
  return run;
}

async function write(change: (state: RefoodState) => RefoodState): Promise<boolean> {
  const repo = getRepository();
  try {
    for (let attempt = 0; attempt <= MAX_CONFLICT_RETRIES; attempt++) {
      const next = change(snapshot?.state ?? emptyState());
      let saved: Snapshot | null;
      if (snapshot) {
        saved = await repo.save(next, snapshot.revision);
      } else {
        saved = await repo.create(next).catch((error: unknown) => {
          if (error instanceof AlreadyExistsError) return null;
          throw error;
        });
      }
      if (saved) {
        show(saved);
        emit({ saveError: null });
        return true;
      }
      // Another device saved first: apply the change again on top of its data.
      snapshot = await repo.load();
    }
  } catch {
    // fall through to the shared failure below
  }
  emit({ saveError: SAVE_FAILED });
  return false;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const serverView: RefoodView = {
  status: { kind: "loading" },
  state: null,
  saveError: null,
};

export function useRefoodView(): RefoodView {
  return useSyncExternalStore(subscribe, () => view, () => serverView);
}

/** Returns `null` until the account's data is readable. */
export function useRefood(): RefoodState | null {
  return useRefoodView().state;
}
