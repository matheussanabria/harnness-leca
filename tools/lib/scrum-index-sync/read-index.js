'use strict';
// Reads the epic index (docs/harness-evolution/00-index.md): epics from the table and the
// "### EP-NN" headings, stories through the shared backlog reader.
const fs = require('node:fs');
const path = require('node:path');
const { readBacklog } = require('../coordination/backlog');

const TABLE_ROW = /^\| \[(EP-\d+)\]\(([^)]+)\) \| (.+?) \| (P\d) \| .+? \| (\d+)\/(\d+) \|$/;
const HEADING = /^### (EP-\d+)\s+(.+?)\s+\((\d+)\/(\d+)\)\s*$/;
const INDEX_DIR = 'docs/harness-evolution';

/** Pure: epic list from index text. Heading titles (short) win over table titles. */
function parseEpics(text) {
  const epics = new Map();
  for (const line of text.split(/\r?\n/)) {
    const row = line.match(TABLE_ROW);
    if (row) {
      const [, id, readme, title, priority] = row;
      epics.set(id, { ...epics.get(id), id, title: title.trim(), priority, readme: `${INDEX_DIR}/${readme}` });
      continue;
    }
    const heading = line.match(HEADING);
    if (heading) {
      const [, id, title] = heading;
      epics.set(id, { priority: null, readme: null, ...epics.get(id), id, title: title.trim() });
    }
  }
  return [...epics.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** Stories as `{id, epic, title, done, docPath}`; `docPath` is repo-relative or null. */
function toStories(backlog) {
  return Object.values(backlog).map((item) => ({
    id: item.id,
    epic: item.epic,
    title: item.title,
    done: item.status === 'done',
    docPath: item.document ? `${INDEX_DIR}/${item.document.replace(/^\.\//, '')}` : null,
  }));
}

function readIndex(root) {
  const file = path.join(root, 'docs', 'harness-evolution', '00-index.md');
  const epics = parseEpics(fs.readFileSync(file, 'utf8'));
  const stories = toStories(readBacklog(root));
  for (const story of stories) {
    if (!epics.some((epic) => epic.id === story.epic)) {
      epics.push({ id: story.epic, title: story.epic, priority: null, readme: null });
    }
  }
  return { epics, stories };
}

module.exports = { parseEpics, toStories, readIndex };
