import { createClient } from "@/lib/supabase/client";
import { emptyState, type RefoodState } from "@/lib/refood/state";

/** The account's saved state and the revision it was read at. */
export type Snapshot = { state: RefoodState; revision: number };

/** Thrown by `create` when the account already has saved data. */
export class AlreadyExistsError extends Error {}

/** Thrown when nobody is signed in, so there is no account to save to. */
export class NotSignedInError extends Error {}

export interface RefoodRepository {
  /** The signed-in account's id, or `null` when nobody is signed in. */
  userId(): Promise<string | null>;
  /** The saved state, or `null` while the account has none yet. */
  load(): Promise<Snapshot | null>;
  /** Saves the first state. Rejects with `AlreadyExistsError` if one exists. */
  create(state: RefoodState): Promise<Snapshot>;
  /** Saves over `revision`. Resolves `null` when another writer got there first. */
  save(state: RefoodState, revision: number): Promise<Snapshot | null>;
}

export function parseState(value: unknown): RefoodState {
  if (typeof value !== "object" || value === null) return emptyState();
  return { ...emptyState(), ...(value as Partial<RefoodState>), version: 1 };
}

const UNIQUE_VIOLATION = "23505";

export function createSupabaseRepository(): RefoodRepository {
  const supabase = createClient();

  async function requireUserId(): Promise<string> {
    const id = await repository.userId();
    if (!id) throw new NotSignedInError();
    return id;
  }

  const repository: RefoodRepository = {
    async userId() {
      const { data } = await supabase.auth.getClaims();
      return data?.claims?.sub ?? null;
    },

    async load() {
      const userId = await requireUserId();
      const { data, error } = await supabase
        .from("refood_data")
        .select("data, revision")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data ? { state: parseState(data.data), revision: data.revision } : null;
    },

    async create(state) {
      await requireUserId();
      const { data, error } = await supabase
        .from("refood_data")
        .insert({ data: state })
        .select("data, revision")
        .single();
      if (error) {
        if (error.code === UNIQUE_VIOLATION) throw new AlreadyExistsError();
        throw error;
      }
      return { state: parseState(data.data), revision: data.revision };
    },

    async save(state, revision) {
      const userId = await requireUserId();
      const { data, error } = await supabase
        .from("refood_data")
        .update({ data: state })
        .eq("user_id", userId)
        .eq("revision", revision)
        .select("data, revision")
        .maybeSingle();
      if (error) throw error;
      return data ? { state: parseState(data.data), revision: data.revision } : null;
    },
  };
  return repository;
}
