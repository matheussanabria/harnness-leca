'use strict';
// Story and epic commands. Every function returns plain JSON-able data; nothing prints here.
const fs = require('node:fs');
const path = require('node:path');
const svc = require('../../../ui/server/services/project-scrum.service');
const { captureStory } = require('../../../ui/server/services/project-scrum-capture');
const guard = require('./guard');
const { doneCheck } = require('./done-check');
const { resolveDossierRoot } = require('../../../ui/server/services/orchestration/workflow-dossier-paths');
const { normalizeLedgerId } = require('../../../ui/server/services/project-scrum-actor');

const UPDATABLE = ['ledgerId', 'title', 'description', 'acceptanceCriteria', 'epicId', 'points', 'priority', 'assignee'];

const view = (s) => ({ id: s.id, key: s.key, title: s.title, laneId: s.laneId, maturity: s.maturity || 'ready', epicId: s.epicId || null, ledgerId: s.ledgerId || null, sprintId: s.sprintId || null, points: s.points ?? null });
const stories = (c) => svc.loadProjectScrum(c.slug, c.projectDir, c.repoRoot).scrum.stories;
/** By id or key; else by ledger id (EP-21.05) when exactly one story carries it. */
const find = (c, id) => {
  const all = stories(c);
  const direct = all.find((s) => s.id === id || s.key === id);
  if (direct) return direct;
  const linked = all.filter((s) => s.ledgerId && s.ledgerId === id);
  if (linked.length === 1) return linked[0];
  throw new Error(linked.length > 1 ? `'${id}' is linked to ${linked.length} stories; use the story id.` : `Story '${id}' not found.`);
};

function list(c, o) {
  return stories(c).filter((s) => (!o.lane || s.laneId === o.lane) && (!o.maturity || (s.maturity || 'ready') === o.maturity) && (!o.epic || s.epicId === o.epic)).map(view);
}

const get = (c, id) => find(c, id);

function capture(c, o) {
  guard.requireActor(o.actor);
  return captureStory(c.slug, c.projectDir, c.repoRoot, { title: o.title, description: o.description, epicId: o.epic, points: o.points ? Number(o.points) : undefined, dedupeKey: o['dedupe-key'] });
}

function update(c, id, o) {
  guard.requireActor(o.actor);
  const patch = JSON.parse(o.json || '{}');
  const extra = Object.keys(patch).filter((k) => !UPDATABLE.includes(k));
  if (extra.length) throw new Error(`Fields not allowed here: ${extra.join(', ')}. Use move, maturity or sprint commands.`);
  const story = find(c, id);
  svc.upsertStory(c.slug, c.projectDir, c.repoRoot, { id: story.id, ...patch });
  return view(find(c, story.id));
}

function link(c, id, o) {
  guard.requireActor(o.actor);
  if (!normalizeLedgerId(o.ledger)) throw new Error('--ledger must be a ledger card id such as EP-19.03.');
  const story = find(c, id);
  svc.upsertStory(c.slug, c.projectDir, c.repoRoot, { id: story.id, ledgerId: o.ledger });
  return { ...view(find(c, story.id)), ledgerId: o.ledger };
}

function move(c, id, o) {
  const actor = guard.requireActor(o.actor);
  guard.assertLane(actor, o.to);
  const story = find(c, id);
  svc.moveStoryToLane(c.slug, c.projectDir, c.repoRoot, story.id, o.from || story.laneId, o.to, undefined, actor);
  return view(find(c, story.id));
}

function maturity(c, id, state, o) {
  const actor = guard.requireActor(o.actor);
  guard.assertMaturity(actor, state);
  const story = find(c, id);
  svc.upsertStory(c.slug, c.projectDir, c.repoRoot, { id: story.id, maturity: state });
  return view(find(c, story.id));
}

/**
 * Dossiers come from the project's configured folder; `--dossiers <dir>` points elsewhere for this read (a project
 * without a configured repository, whose dossiers live in a checkout).
 */
function dossierRootOf(c, o) {
  if (o.dossiers === undefined) return resolveDossierRoot(c.projectDir).root;
  const root = path.resolve(String(o.dossiers));
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error(`--dossiers: folder not found: ${root}`);
  return root;
}

const check = (c, id, o) => doneCheck(find(c, id), o, { dossierRoot: dossierRootOf(c, o) });

function epics(c) {
  return svc.loadProjectScrum(c.slug, c.projectDir, c.repoRoot).scrum.epics || [];
}

module.exports = { list, get, capture, update, link, move, maturity, check, epics };
