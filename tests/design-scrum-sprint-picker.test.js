import test from "node:test";
import assert from "node:assert/strict";
import { sprintNumber, sortSprints, groupSprints, sprintMatchesQuery, sprintGroupId, countCompleted } from "../ui/public/js/modules/design-scrum-sprint-model.js";

const sprints = [
  { id: "a", name: "Sprint 2", status: "completed", startDate: "2026-01-05" },
  { id: "b", name: "Sprint 10", status: "completed", startDate: "2026-03-02" },
  { id: "c", name: "Sprint 9", status: "completed", startDate: "2026-02-16" },
  { id: "d", name: "Sprint 42", status: "active", startDate: "2026-10-27" },
  { id: "e", name: "Sprint 44", status: "active", startDate: "2026-10-27" },
  { id: "f", name: "Sprint 45", status: "planned", startDate: "2026-12-10" },
  { id: "g", name: "DIS Sprint Ago/22", status: "completed", startDate: "2022-08-01" },
];

test("numero da sprint vem do nome e nunca de ordem lexicografica", () => {
  assert.equal(sprintNumber("Sprint 42"), 42);
  assert.equal(sprintNumber("DIS Sprint Ago/22"), null);
  const names = sortSprints([{ name: "Sprint 10" }, { name: "Sprint 2" }, { name: "Sprint 1" }], "asc").map((s) => s.name);
  assert.deepEqual(names, ["Sprint 1", "Sprint 2", "Sprint 10"]);
});

test("empate de data desempata pelo numero; desc inverte", () => {
  assert.deepEqual(sortSprints(sprints.filter((s) => s.status === "active"), "asc").map((s) => s.name), ["Sprint 42", "Sprint 44"]);
  assert.deepEqual(sortSprints(sprints.filter((s) => s.status === "active"), "desc").map((s) => s.name), ["Sprint 44", "Sprint 42"]);
});

test("agrupa em Ativas, Planejadas e Concluidas, nessa ordem", () => {
  const groups = groupSprints(sprints, { order: "desc" });
  assert.deepEqual(groups.map((g) => g.id), ["active", "planned", "completed"]);
  assert.deepEqual(groups[2].items.map((s) => s.name), ["Sprint 10", "Sprint 9", "Sprint 2", "DIS Sprint Ago/22"]);
});

test("ocultar concluidas esconde o grupo, mas mantem a sprint selecionada", () => {
  assert.deepEqual(groupSprints(sprints, { hideCompleted: true }).map((g) => g.id), ["active", "planned"]);
  const kept = groupSprints(sprints, { hideCompleted: true, selectedId: "c" }).find((g) => g.id === "completed");
  assert.deepEqual(kept.items.map((s) => s.id), ["c"]);
  assert.equal(kept.total, 4);
  assert.equal(countCompleted(sprints), 4);
});

test("busca por numero exato ou parte do nome, sem acento nem caixa", () => {
  assert.ok(sprintMatchesQuery(sprints[3], "42"));
  assert.ok(!sprintMatchesQuery(sprints[3], "4"), "numero e exato: 4 nao e 42");
  assert.ok(sprintMatchesQuery(sprints[6], "ago"));
  assert.deepEqual(groupSprints(sprints, { query: "sprint 4" }).flatMap((g) => g.items.map((s) => s.name)), ["Sprint 44", "Sprint 42", "Sprint 45"]);
  assert.deepEqual(groupSprints(sprints, { query: "zzz" }), []);
});

test("situacoes desconhecidas contam como concluidas", () => {
  assert.equal(sprintGroupId({ status: "closed" }), "completed");
  assert.equal(sprintGroupId({ status: "planned" }), "planned");
});
