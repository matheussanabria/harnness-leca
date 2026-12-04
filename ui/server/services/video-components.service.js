// @ts-check
"use strict";
/**
 * Components of the video Atelier (EP-30.24, phase C): a block without script text that the person saved or that comes
 * with the Atelier, to be copied into any scene of the project. A component is { id, name, type, slot, role, props,
 * adjust }. Applying a component copies it: editing the copy never changes the component or other scenes. What belongs
 * to one narration (`at`, `times`) is dropped on the way in and out. The focal block of a scene is not a component.
 * Saved ones live in design/video-components.json of the project; library scopes beyond the project are EP-30.25.
 */
const fs = require("fs");
const path = require("path");
const { blockV2 } = require("./video-blocks");
const { plainTextProblem } = require("./video-scenes-schema.service");

const FILE = path.join("design", "video-components.json");
const MAX_SAVED = 40;
const MAX_NAME = 40;
const NARRATION_PROPS = ["at", "times"];

/** @param {string} id @param {string} name @param {string} type @param {string} slot @param {Record<string, unknown>} props */
const native = (id, name, type, slot, props) => ({ id, name, type, slot, role: "background", props, adjust: {}, native: true });

/** The components that come with the Atelier: the illustration blocks of EP-30.21 with a ready example. */
const NATIVE = Object.freeze([
  native("native-window", "Janela de código", "file-window", "window", { header: "editor", items: ["skills/", "SKILL.md", "manifest.yaml"], icons: ["folder-open", "file-lines", "file-code"], depth: [0, 1, 1], highlight: 1 }),
  native("native-list", "Lista de ícones", "icon-list", "list", { items: ["O quê", "Por quê", "Quem"], icons: ["magnifying-glass", "bullseye", "users"] }),
  native("native-flow", "Fluxo de ícones", "icon-flow", "flow", { items: ["pedido", "agente", "vídeo"], icons: ["keyboard", "gears", "film"] }),
  native("native-badge", "Selo do assunto", "icon-badge", "badge", { icon: "wand-magic-sparkles" }),
]);

class ComponentError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** @param {string} projectDir @returns {any[]} the saved components of the project */
function readSaved(projectDir) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(projectDir, FILE), "utf8"));
    return doc && doc.schema === "video-components@1" && Array.isArray(doc.components) ? doc.components : [];
  } catch { return []; }
}

/** @param {string} projectDir @param {any[]} components */
function writeSaved(projectDir, components) {
  const file = path.join(projectDir, FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify({ schema: "video-components@1", components }, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, file);
}

/** @param {string} projectDir @returns {any[]} the native components and then the saved ones */
const listComponents = (projectDir) => [...NATIVE, ...readSaved(projectDir).map((c) => ({ ...c, native: false }))];

/** @param {string} projectDir @param {string} id @returns {any} the component, or throws 404 */
function getComponent(projectDir, id) {
  const found = listComponents(projectDir).find((c) => c.id === id);
  if (!found) throw new ComponentError(404, "component_not_found", "Componente não encontrado.");
  return found;
}

/** @param {Record<string, any>} props @returns {Record<string, any>} the props without what belongs to one narration */
function portableProps(props) {
  const copy = JSON.parse(JSON.stringify(props || {}));
  for (const key of NARRATION_PROPS) delete copy[key];
  return copy;
}

/**
 * Saves a block of a scene as a component of the project.
 * @param {string} projectDir @param {unknown} name @param {any} block the block as stored in the scene
 * @returns {any} the saved component
 */
function saveComponent(projectDir, name, block) {
  const problem = plainTextProblem(name, MAX_NAME);
  if (problem) throw new ComponentError(422, "name_invalid", `Nome: ${problem.message}`);
  const clean = String(name).trim().replace(/\s+/g, " ");
  if (block && block.role === "focal") throw new ComponentError(422, "focal_not_allowed", "O destaque da cena não vira componente.");
  const impl = block && blockV2(block.type);
  if (!impl || impl.text !== "none") throw new ComponentError(422, "block_not_componentizable", "Só elementos sem texto do roteiro (janela, lista, fluxo, selo, barra...) viram componente.");
  const saved = readSaved(projectDir);
  if (saved.length >= MAX_SAVED) throw new ComponentError(422, "library_full", `O projeto guarda até ${MAX_SAVED} componentes.`);
  if (listComponents(projectDir).some((c) => c.name.toLowerCase() === clean.toLowerCase())) throw new ComponentError(409, "name_taken", `O nome "${clean}" já existe neste projeto.`);
  const id = `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const component = { id, name: clean, type: block.type, slot: block.slot, role: block.role, props: portableProps(block.props), adjust: block.adjust || {} };
  writeSaved(projectDir, [...saved, component]);
  return { ...component, native: false };
}

/** @param {string} projectDir @param {string} id @param {unknown} name @returns {any} */
function renameComponent(projectDir, id, name) {
  const problem = plainTextProblem(name, MAX_NAME);
  if (problem) throw new ComponentError(422, "name_invalid", `Nome: ${problem.message}`);
  const clean = String(name).trim().replace(/\s+/g, " ");
  const saved = readSaved(projectDir);
  if (!saved.some((c) => c.id === id)) throw new ComponentError(404, "component_not_found", "Só componentes salvos podem ser renomeados.");
  if (listComponents(projectDir).some((c) => c.id !== id && c.name.toLowerCase() === clean.toLowerCase())) throw new ComponentError(409, "name_taken", `O nome "${clean}" já existe neste projeto.`);
  writeSaved(projectDir, saved.map((c) => (c.id === id ? { ...c, name: clean } : c)));
  return { ...saved.find((c) => c.id === id), name: clean, native: false };
}

/** Deleting a component never touches the scenes that already copied it. @param {string} projectDir @param {string} id */
function deleteComponent(projectDir, id) {
  const saved = readSaved(projectDir);
  if (!saved.some((c) => c.id === id)) throw new ComponentError(404, "component_not_found", "Só componentes salvos podem ser excluídos.");
  writeSaved(projectDir, saved.filter((c) => c.id !== id));
}

/** @param {any} component @param {string} slot @returns {any} a new scene block copied from the component */
const blockFrom = (component, slot) => ({
  type: component.type, role: component.role, slot, props: portableProps(component.props),
  ...(component.adjust && Object.keys(component.adjust).length ? { adjust: { ...component.adjust } } : {}),
});

module.exports = { listComponents, getComponent, saveComponent, renameComponent, deleteComponent, blockFrom, ComponentError, NATIVE, FILE };
