"use client";

import { useSyncExternalStore } from "react";

import { emptyState, type RefoodState } from "@/lib/refood/state";

/**
 * The whole app state lives in this browser's localStorage (single device,
 * no login). localStorage stays the source of truth so a reopened tab sees
 * exactly what was saved.
 */
export const STORAGE_KEY = "refood:v1";

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedState: RefoodState = emptyState();

function read(): RefoodState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedState = parse(raw);
  }
  return cachedState;
}

function parse(raw: string | null): RefoodState {
  if (!raw) return emptyState();
  try {
    const value = JSON.parse(raw) as Partial<RefoodState>;
    return { ...emptyState(), ...value, version: 1 };
  } catch {
    return emptyState();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function updateRefood(change: (state: RefoodState) => RefoodState) {
  const next = change(read());
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

/** Returns `null` until the saved state is readable (server render, hydration). */
export function useRefood(): RefoodState | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
