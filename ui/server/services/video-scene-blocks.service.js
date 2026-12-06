// @ts-check
"use strict";
/**
 * Block changes of one scene for the scene editor (EP-30.22 to EP-30.24): adjust a block, add a component, remove a block,
 * move a block to another slot of the layout. Pure on the scene: returns the new block list or throws a refusal that names
 * the reason. The compiler still has the last word on whether the result fits.
 */
const { VideoScenesError } = require("./video-scenes-store.service");
const { getComponent, blockFrom } = require("./video-components.service");
const { slotsOf } = require("./video-layouts");

/** @param {string} code @param {string} message @param {number} [status] */
const refuse = (code, message, status = 422) => new VideoScenesError(status, code, message);

/** @param {any} scene @param {number} index @returns {any} the block, or throws 404 */
function blockAt(scene, index) {
  const block = scene.blocks[index];
  if (!block) throw refuse("block_not_found", `A cena não tem o bloco ${index}.`, 404);
  return block;
}

/** @param {any} scene @param {string} slot @returns {void} throws when the slot is not a free slot of the layout of the scene */
function requireFreeSlot(scene, slot) {
  const slots = slotsOf(scene.layout);
  if (!slots.includes(slot)) throw refuse("slot_unknown", `O layout desta cena não tem o slot "${slot}". Slots: ${slots.join(", ")}.`);
  if (scene.blocks.some((/** @type {any} */ b) => b.slot === slot)) throw refuse("slot_taken", `O slot "${slot}" já tem um elemento.`);
}

/**
 * @param {string} projectDir @param {any} scene @param {Record<string, any>} changes
 * @returns {any[] | null} the new blocks of the scene, or null when the changes do not touch the blocks
 */
function applyBlockChanges(projectDir, scene, changes) {
  let blocks = scene.blocks;
  if ("adjust" in changes) {
    blockAt(scene, changes.adjust.block);
    blocks = blocks.map((/** @type {any} */ b, /** @type {number} */ k) => {
      if (k !== changes.adjust.block) return b;
      const { adjust, ...rest } = b;
      return changes.adjust.set && Object.keys(changes.adjust.set).length ? { ...rest, adjust: changes.adjust.set } : rest;
    });
  }
  if ("blockSlot" in changes) {
    const block = blockAt({ ...scene, blocks }, changes.blockSlot.block);
    if (block.slot !== changes.blockSlot.slot) requireFreeSlot({ ...scene, blocks }, changes.blockSlot.slot);
    blocks = blocks.map((/** @type {any} */ b, /** @type {number} */ k) => (k === changes.blockSlot.block ? { ...b, slot: changes.blockSlot.slot } : b));
  }
  if ("removeBlock" in changes) {
    const block = blockAt({ ...scene, blocks }, changes.removeBlock);
    if (block.role === "focal") throw refuse("focal_required", "O destaque da cena não pode ser removido; cada cena precisa de um.");
    blocks = blocks.filter((/** @type {any} */ _, /** @type {number} */ k) => k !== changes.removeBlock);
  }
  if ("addBlock" in changes) {
    let component;
    try { component = getComponent(projectDir, changes.addBlock.component); } catch (err) { throw refuse(/** @type {any} */ (err).code || "component_not_found", /** @type {any} */ (err).message, 404); }
    requireFreeSlot({ ...scene, blocks }, changes.addBlock.slot);
    blocks = [...blocks, blockFrom(component, changes.addBlock.slot)];
  }
  return blocks === scene.blocks ? null : blocks;
}

module.exports = { applyBlockChanges };
