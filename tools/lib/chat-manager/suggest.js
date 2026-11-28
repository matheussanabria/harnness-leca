// @ts-check
// Suggests the project a chat belongs to, with no model: TF-IDF vectors compared by cosine. A project's profile is
// its slug, instructions.md, memory.md, context file names and the titles of the chats already filed in it; a chat's
// vector is its title (weighted) plus the opening of the conversation. Words found in many projects count less.
const fs = require("fs");
const path = require("path");
const { listProjects, listChats, excerpt } = require("./inventory");
const { stripFrontmatter } = require("../chat-format");

const STOP = new Set(("para como mais mas com uma uns umas dos das nos nas por que não nao sim isso esse essa este esta "
  + "pelo pela entre sobre quando onde qual quais ainda tambem também voce você the and for with that this from have not "
  + "you are was were will can has but all any into what when which then them they there their would should could "
  + "about claude project projeto agente arquivo arquivos chat chats pergunta usuario contexto elemento").split(/\s+/));

// Fewer distinct words than this ("teste", "ola") is not enough evidence to move a chat.
const MIN_TERMS = 8;

/** @param {string} text @returns {Map<string, number>} term frequency */
function tokenize(text) {
  const tf = new Map();
  const plain = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const word of plain.split(/[^a-z0-9]+/)) {
    if (word.length < 4 || word.length > 30 || STOP.has(word) || /^\d+$/.test(word)) continue;
    tf.set(word, (tf.get(word) || 0) + 1);
  }
  return tf;
}

/** @param {string} p */
const readSafe = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return ""; } };

/** @param {string} text strips tool-injected boilerplate that says nothing about the subject */
const clean = (text) => text.replace(/<(browser_instruction|system-reminder|project-harness)>[\s\S]*?<\/\1>/g, " ");

/** @param {string} projectsDir @param {string} slug @returns {Map<string, number>} */
function profileOf(projectsDir, slug) {
  const dir = path.join(projectsDir, slug);
  const tf = new Map();
  const add = (/** @type {string} */ text, weight = 1) => {
    for (const [w, n] of tokenize(text)) tf.set(w, (tf.get(w) || 0) + n * weight);
  };
  add(slug.replace(/[-_]/g, " "), 5);
  add(readSafe(path.join(dir, "instructions.md")), 2);
  add(readSafe(path.join(dir, "memory.md")));
  try { add(fs.readdirSync(path.join(dir, "context")).join(" ").replace(/[-_.]/g, " ")); } catch { /* no context folder */ }
  add(listChats(projectsDir, slug).map((c) => c.title).join(" \n "), 3);
  return tf;
}

/** @param {Map<string, number>} tf @param {Map<string, number>} idf @returns {Map<string, number>} unit vector */
function vectorize(tf, idf) {
  const vec = new Map();
  let norm = 0;
  for (const [w, n] of tf) {
    const weight = (1 + Math.log(n)) * (idf.get(w) ?? 1);
    vec.set(w, weight);
    norm += weight * weight;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [w, v] of vec) vec.set(w, v / norm);
  return vec;
}

const cosine = (/** @type {Map<string, number>} */ a, /** @type {Map<string, number>} */ b) => {
  let sum = 0;
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const [w, v] of small) sum += v * (big.get(w) || 0);
  return sum;
};

/**
 * Builds the scorer once for all projects.
 * @param {string} projectsDir @param {string[]} [slugs]
 */
function createSuggester(projectsDir, slugs = listProjects(projectsDir)) {
  const profiles = new Map(slugs.map((s) => [s, profileOf(projectsDir, s)]));
  const df = new Map();
  for (const tf of profiles.values()) for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  const total = Math.max(1, profiles.size);
  const idf = new Map([...df].map(([w, n]) => [w, Math.log(1 + total / n)]));
  const vectors = new Map([...profiles].map(([s, tf]) => [s, vectorize(tf, idf)]));

  /** @param {string} project @param {string} file @param {string} title
   *  @returns {{ current: number, ranked: { project: string, score: number }[], suggested: string|null }} */
  function suggest(project, file, title) {
    let body = "";
    try { body = clean(stripFrontmatter(excerpt(projectsDir, project, file))); } catch { /* unreadable: score the title only */ }
    const tf = tokenize(body);
    for (const [w, n] of tokenize(title)) tf.set(w, (tf.get(w) || 0) + n * 3);
    const vec = vectorize(tf, idf);
    const signal = tf.size;
    const ranked = [...vectors].map(([p, v]) => ({ project: p, score: Math.round(cosine(vec, v) * 1000) / 1000 }))
      .sort((a, b) => b.score - a.score);
    const current = ranked.find((r) => r.project === project)?.score ?? 0;
    const best = ranked[0];
    // Suggest a move only on a clear margin, so borderline chats are left where they are.
    const suggested = best && best.project !== project && signal >= MIN_TERMS && best.score >= 0.08 && best.score >= current * 1.4 ? best.project : null;
    return { current, ranked: ranked.slice(0, 3), suggested };
  }

  return { suggest, projects: [...profiles.keys()] };
}

module.exports = { createSuggester, tokenize };
