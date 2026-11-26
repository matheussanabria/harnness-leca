// Save session of one open flow (EP-21.08): keeps the revision the server expects, so a stale tab gets a 409
// (conflict) instead of overwriting newer work. Pure over an injected API; same contract as the diagram session.
import type { FlowApi } from "./api.ts";
import type { FlowData } from "./types.ts";

export interface FlowSession {
  save(data: FlowData): Promise<void>;
  rename(title: string): Promise<void>;
  rev(): number;
  /** Takes the server's current revision, used when the person keeps their version after a conflict. */
  adopt(rev: number): void;
}

export function createFlowSession(api: FlowApi, id: string, start: { rev: number }): FlowSession {
  let rev = start.rev;
  return {
    async save(data) {
      rev = (await api.update(id, { rev, data })).rev;
    },
    async rename(title) {
      rev = (await api.update(id, { rev, title })).rev;
    },
    rev: () => rev,
    adopt(next) {
      rev = next;
    },
  };
}
