import {
  AlreadyExistsError,
  NotSignedInError,
  type RefoodRepository,
  type Snapshot,
} from "@/lib/refood/repository";
import type { RefoodState } from "@/lib/refood/state";

/**
 * An in-memory stand-in for the account storage, shared by tests. `accounts`
 * maps an account id to its saved data; `failNext` makes the next calls fail.
 */
export function createFakeRepository(
  options: { userId?: string | null; accounts?: Map<string, Snapshot> } = {}
) {
  const accounts = options.accounts ?? new Map<string, Snapshot>();
  const fake = {
    userId: options.userId === undefined ? "user-1" : options.userId,
    accounts,
    failNext: 0,
    calls: [] as string[],
  };

  function guard(call: string): string {
    fake.calls.push(call);
    if (!fake.userId) throw new NotSignedInError();
    if (fake.failNext > 0) {
      fake.failNext -= 1;
      throw new Error("network down");
    }
    return fake.userId;
  }

  const repository: RefoodRepository = {
    async userId() {
      return fake.userId;
    },
    async load() {
      return accounts.get(guard("load")) ?? null;
    },
    async create(state: RefoodState) {
      const id = guard("create");
      if (accounts.has(id)) throw new AlreadyExistsError();
      const snapshot = { state, revision: 1 };
      accounts.set(id, snapshot);
      return snapshot;
    },
    async save(state: RefoodState, revision: number) {
      const id = guard("save");
      const current = accounts.get(id);
      if (!current || current.revision !== revision) return null;
      const snapshot = { state, revision: revision + 1 };
      accounts.set(id, snapshot);
      return snapshot;
    },
  };
  return Object.assign(repository, { fake });
}
