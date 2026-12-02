'use strict';
// Pure planner: given the stored board and the parsed index, returns the next epics and
// stories plus a report. Never deletes a card and never touches lane, sprint, maturity,
// points, assignee or impediments of an existing card.

const PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6', '#ec4899', '#84cc16'];
const DOC_PREFIX = 'docs/harness-evolution/';
const EPIC_ID = /^EP-\d{2}$/;

const colorFor = (epicId) => PALETTE[Number(epicId.slice(3)) % PALETTE.length];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function epicDescription(epic) {
  const parts = [epic.priority, epic.readme && `README: ${epic.readme}`].filter(Boolean);
  return parts.join(' | ') || null;
}

function planEpics(stored, indexEpics, counts) {
  const next = stored.map((epic) => ({ ...epic }));
  for (const item of indexEpics) {
    const wanted = { title: item.title, description: epicDescription(item), color: colorFor(item.id) };
    const current = next.find((epic) => epic.id === item.id);
    if (!current) {
      next.push({ id: item.id, ...wanted });
      counts.created += 1;
    } else if (!same({ title: current.title, description: current.description, color: current.color }, wanted)) {
      Object.assign(current, wanted);
      counts.updated += 1;
    } else counts.unchanged += 1;
  }
  return next;
}

function newStory(item, now) {
  const base = {
    id: item.id.toLowerCase().replace('.', '-'),
    key: item.id,
    ledgerId: item.id,
    title: item.title,
    description: item.docPath,
    acceptanceCriteria: [],
    epicId: item.epic,
    sprintId: null,
    points: null,
    priority: null,
    assignee: null,
    origin: 'index-import',
    updatedAt: now,
  };
  return item.done
    ? { ...base, laneId: 'concluido', status: 'done' }
    : { ...base, laneId: 'backlog', status: 'todo', maturity: 'draft' };
}

/** Only fills the document path when the card has none or already holds an index path. */
function syncedDescription(card, item) {
  if (!item.docPath) return card.description;
  const free = !card.description || String(card.description).startsWith(DOC_PREFIX);
  return free ? item.docPath : card.description;
}

function hasDrift(item, card) {
  return item.done ? card.laneId !== 'concluido' : card.laneId === 'concluido';
}

function planStories(stored, indexStories, report, now) {
  const next = [...stored];
  for (const item of indexStories) {
    const byLedger = next.findIndex((card) => card.ledgerId === item.id);
    const index = byLedger >= 0 ? byLedger : next.findIndex((card) => !card.ledgerId && card.key === item.id);
    if (index < 0) {
      next.push(newStory(item, now));
      report.stories.created.push(item.id);
      continue;
    }
    const card = next[index];
    const patch = { title: item.title, epicId: item.epic, description: syncedDescription(card, item) };
    if (Object.keys(patch).some((field) => !same(card[field], patch[field]))) {
      next[index] = { ...card, ...patch };
      report.stories.updated.push(item.id);
    } else report.stories.unchanged.push(item.id);
    if (hasDrift(item, card)) {
      report.drift.push({ id: item.id, index: item.done ? 'done' : 'open', laneId: card.laneId || null });
    }
  }
  const inIndex = new Set(indexStories.map((item) => item.id));
  for (const card of stored) {
    if (card.origin === 'index-import' && !inIndex.has(card.ledgerId)) report.orphans.push(card.ledgerId || card.id);
  }
  return next;
}

/** @returns {{epics: object[], stories: object[], report: object}} */
function planSync(stored, index, now = new Date().toISOString()) {
  const report = {
    epics: { created: 0, updated: 0, unchanged: 0 },
    stories: { created: [], updated: [], unchanged: [] },
    drift: [],
    orphans: [],
    withoutEpic: [],
  };
  const indexEpics = index.epics.filter((epic) => EPIC_ID.test(epic.id));
  const epics = planEpics(stored.epics || [], indexEpics, report.epics);
  const stories = planStories(stored.stories || [], index.stories, report, now);
  report.withoutEpic = stories
    .filter((card) => !card.epicId)
    .map((card) => ({ id: card.id, key: card.key, title: card.title }));
  report.changes = report.epics.created + report.epics.updated
    + report.stories.created.length + report.stories.updated.length;
  return { epics, stories, report };
}

module.exports = { planSync, colorFor };
