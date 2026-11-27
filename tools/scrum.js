#!/usr/bin/env node
'use strict';
// Scrum CRUD for agents and scripts. JSON on stdout, errors on stderr. Exit: 0 ok, 1 error, 2 usage, 3 needs human.
//   node tools/scrum.js story list|get|capture|update|link|move|maturity|done-check ... [--project slug] [--actor human:x|agent:engine:run]
//     done-check <id|ledger id> [--tests pass] [--lint pass|na:why] [--browser ...] [--map ...] [--stages na:why] [--commit <sha>|awaiting-user] [--dossiers dir]; exit 3 while items are open
//   node tools/scrum.js sprint list|create|plan|start|close ...  (start and close need a human actor)
//   node tools/scrum.js epic list
const { resolveContext } = require('./lib/scrum-cli/context');
const cmd = require('./lib/scrum-cli/commands');
const sprint = require('./lib/scrum-cli/sprint-commands');
const { GuardError } = require('./lib/scrum-cli/guard');

function parse(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) { opt[argv[i].slice(2)] = argv[i + 1]; i += 1; } else pos.push(argv[i]);
  }
  return { pos, opt };
}

function run(pos, opt) {
  const [group, action, a, b] = pos;
  const c = resolveContext(opt.project);
  if (group === 'epic' && action === 'list') return cmd.epics(c);
  if (group === 'sprint') {
    const sprints = { list: () => sprint.list(c), create: () => sprint.create(c, opt), plan: () => sprint.plan(c, a, opt), start: () => sprint.start(c, a, opt), close: () => sprint.close(c, a, opt) };
    return sprints[action] ? sprints[action]() : undefined;
  }
  if (group !== 'story') return undefined;
  const table = {
    list: () => cmd.list(c, opt),
    get: () => cmd.get(c, a),
    capture: () => cmd.capture(c, opt),
    update: () => cmd.update(c, a, opt),
    link: () => cmd.link(c, a, opt),
    move: () => cmd.move(c, a, opt),
    maturity: () => cmd.maturity(c, a, b, opt),
    'done-check': () => cmd.check(c, a, opt),
  };
  return table[action] ? table[action]() : undefined;
}

try {
  const { pos, opt } = parse(process.argv.slice(2));
  const result = run(pos, opt);
  if (result === undefined) { console.error('usage: node tools/scrum.js story list|get|capture|update|link|move|maturity|done-check | sprint list|create|plan|start|close | epic list'); process.exit(2); }
  console.log(JSON.stringify(result, null, 2));
  if (result && result.ready === false) process.exit(3);
} catch (err) {
  console.error(err.message);
  process.exit(err instanceof GuardError ? 3 : 1);
}
