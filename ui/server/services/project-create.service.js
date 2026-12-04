// @ts-check
// EP-22.07: creates projects/<slug> with the standard structure of a real project. Never overwrites anything.
const fs = require("node:fs");
const path = require("node:path");
const { slugify } = require("../../../tools/lib/text");
const { planCodex } = require("../../../tools/lib/export/codex");
const { writeManagedBlock } = require("../../../tools/lib/export/managed-file");
const { getProjects } = require("../config");
const { RESERVED_SLUGS } = require("../scope/reserved");
const { readTaxonomy } = require("./project-meta.service");
const { defaultMeta, validateCategory } = require("./project-meta-normalize");

const DIRS = Object.freeze(["agents", "canvas", "chats", "context", "coordination", "design", "memory", "scheduled", "skills", "ui-state", "video", "workflows"]);
const WINDOWS_DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)$/;
const MAX_NAME = 60;

class ProjectCreateError extends Error {
  /** @param {string} code @param {string} field @param {string} message @param {number} [status] */
  constructor(code, field, message, status = 400) {
    super(message);
    this.code = code;
    this.field = field;
    this.status = status;
  }
}

/** @param {unknown} name @returns {string} the folder name for a typed project name */
function slugFor(name) {
  const text = typeof name === "string" ? name.trim() : "";
  const slug = text && text.length <= MAX_NAME && /[a-z0-9]/i.test(text.normalize("NFD")) ? slugify(text) : "";
  if (!slug || WINDOWS_DEVICE.test(slug) || RESERVED_SLUGS.includes(slug)) {
    throw new ProjectCreateError("INVALID_NAME", "name", "Informe um nome com letras ou números, de até 60 caracteres, que não seja reservado.");
  }
  return slug;
}

const json = (/** @type {unknown} */ value) => `${JSON.stringify(value, null, 2)}\n`;

/** @param {string} slug @param {string | null} category */
function filesFor(slug, category) {
  return {
    "instructions.md": "# Instruções do projeto\n<!-- Equivale ao campo \"Instruções\" do projeto: como o Claude deve se comportar aqui. -->\n",
    "memory.md": `# Memória do projeto ${slug}\n<!-- Gerado por tools/memory.js. Não editar: use tools/memory.js save. -->\n`,
    "project.json": json({ workspace: "", mirrorToWorkspace: false, layers: { disable: { skills: [], agents: [], workflows: [] } } }),
    "project-meta.json": json({ ...defaultMeta(), category, updatedAt: new Date().toISOString() }),
    // An existing (empty) stories array keeps the board from being seeded with sample data.
    "scrum.json": json({ schemaVersion: 2, sprints: [], epics: [], stories: [] }),
  };
}

/**
 * @param {{ name?: unknown, category?: unknown }} input
 * @param {{ projectsDir?: string }} [deps]
 * @returns {{ slug: string }}
 */
function createProject({ name, category } = {}, { projectsDir = getProjects() } = {}) {
  const slug = slugFor(name);
  /** @type {any} */
  const checked = validateCategory(category || null, readTaxonomy());
  if (!checked.ok) throw new ProjectCreateError(checked.error.code, checked.error.field, checked.error.message);
  const dir = path.join(projectsDir, slug);
  try {
    fs.mkdirSync(projectsDir, { recursive: true });
    fs.mkdirSync(dir); // not recursive: an existing folder fails here, atomically
  } catch (error) {
    if (/** @type {any} */ (error).code === "EEXIST") throw new ProjectCreateError("PROJECT_EXISTS", "name", `Já existe um projeto na pasta ${slug}.`, 409);
    throw error;
  }
  try {
    for (const sub of DIRS) fs.mkdirSync(path.join(dir, sub));
    for (const [file, content] of Object.entries(filesFor(slug, checked.value ?? null))) fs.writeFileSync(path.join(dir, file), content, { flag: "wx" });
    const [agents] = planCodex({ slug }, { codexProjectsDir: projectsDir }).writes;
    writeManagedBlock(agents.file, agents.content, { log: () => {} });
  } catch (error) {
    fs.rmSync(dir, { recursive: true, force: true }); // only the folder this call has just created
    throw error;
  }
  return { slug };
}

module.exports = { ProjectCreateError, createProject, slugFor, DIRS };
