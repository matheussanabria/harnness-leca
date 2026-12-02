// @ts-check
'use strict';
// EP-22.06: pure plan of `project-meta.js seed`. No I/O: the CLI reads the table, the folder and the taxonomy, then applies the plan.
// Rule: a category is only filled where there is none. Existing categories, tags, flags and broken files are never touched.

/**
 * Flattens the table file into slug -> category (null = deliberately without category).
 * @param {any} table @param {{ id: string }[]} taxonomy
 * @returns {{ ok: true, byslug: Map<string, string | null> } | { ok: false, errors: string[] }}
 */
function readTable(table, taxonomy) {
  /** @type {string[]} */ const errors = [];
  /** @type {Map<string, string | null>} */ const byslug = new Map();
  const known = new Set(taxonomy.map((c) => c.id));
  const put = (/** @type {string} */ slug, /** @type {string | null} */ category) => {
    if (byslug.has(slug)) errors.push(`${slug} appears more than once in the table.`);
    byslug.set(slug, category);
  };
  const groups = table && typeof table.categories === 'object' && table.categories ? Object.entries(table.categories) : [];
  if (!groups.length) errors.push('The table has no "categories".');
  for (const [category, slugs] of groups) {
    if (!known.has(category)) errors.push(`Category "${category}" is not in the taxonomy.`);
    for (const slug of Array.isArray(slugs) ? slugs : []) put(String(slug), category);
  }
  for (const slug of Array.isArray(table && table.withoutCategory) ? table.withoutCategory : []) put(String(slug), null);
  return errors.length ? { ok: false, errors } : { ok: true, byslug };
}

/** @typedef {{ slug: string, action: 'set' | 'keep' | 'invalid' | 'none' | 'no-entry' | 'missing', category?: string, current?: string | null }} Row */

/**
 * @param {Map<string, string | null>} byslug
 * @param {{ slug: string, category: string | null, invalid: boolean }[]} projects what listMeta returns for the real folder
 * @returns {Row[]}
 */
function planSeed(byslug, projects) {
  /** @type {Row[]} */
  const rows = projects.map((p) => {
    if (!byslug.has(p.slug)) return { slug: p.slug, action: 'no-entry' };
    const wanted = byslug.get(p.slug);
    if (p.invalid) return { slug: p.slug, action: 'invalid' };
    if (p.category) return { slug: p.slug, action: 'keep', current: p.category };
    if (wanted === null || wanted === undefined) return { slug: p.slug, action: 'none' };
    return { slug: p.slug, action: 'set', category: wanted };
  });
  const present = new Set(projects.map((p) => p.slug));
  for (const slug of byslug.keys()) if (!present.has(slug)) rows.push({ slug, action: 'missing' });
  return rows.sort((a, b) => a.slug.localeCompare(b.slug));
}

const LABELS = {
  invalid: 'skipped (project-meta.json is invalid; fix it first)',
  none: 'stays without category (decided)',
  'no-entry': 'not in the table (left alone)',
  missing: 'in the table, folder not found',
};

/** @param {Row[]} plan @param {boolean} applied */
function formatPlan(plan, applied) {
  const text = (/** @type {Row} */ r) => {
    if (r.action === 'set') return `${applied ? 'set' : 'will set'} -> ${r.category}`;
    if (r.action === 'keep') return `keeps its category (${r.current})`;
    return LABELS[r.action];
  };
  const lines = plan.map((r) => `  ${r.slug.padEnd(38)} ${text(r)}`);
  const count = plan.filter((r) => r.action === 'set').length;
  return [...lines, `${count} project(s) ${applied ? 'updated' : 'would be updated'}, ${plan.length - count} left as they are.`].join('\n');
}

module.exports = { readTable, planSeed, formatPlan };
