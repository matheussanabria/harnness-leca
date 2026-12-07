const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const code = fs.readFileSync(path.resolve(__dirname, "..", "ui", "public", "js", "modules", "prototype-bridge-pick.js"), "utf8");

/** Fake element: opacity decides visibility, rect and text decide whether it is a full-frame backdrop. */
const fake = (id, { opacity = "1", w = 100, h = 100, text = "" } = {}) => ({
  id, opacity, textContent: text, children: [], parentElement: null,
  matches: () => true, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }),
});

function setup(stack) {
  const documentElement = { clientWidth: 1080, clientHeight: 1920 };
  const win = { top: {}, addEventListener() {}, __harnessBridge: {} };
  const document = {
    documentElement, body: { appendChild() {} }, contains: () => true,
    elementsFromPoint: () => stack, querySelector: () => null, createElement: () => ({ style: {}, setAttribute() {} }),
  };
  const getComputedStyle = (el) => ({ display: "block", visibility: "visible", opacity: el.opacity });
  vm.runInNewContext(code, { window: win, document, getComputedStyle, requestAnimationFrame: () => 1, cancelAnimationFrame() {} });
  return win.__harnessBridge;
}

test("CP-pick: a transparent full-frame layer on top does not steal the click", () => {
  const flash = fake("flash", { opacity: "0", w: 1080, h: 1920 });
  const title = fake("title", { w: 400, h: 80, text: "Oi" });
  const bridge = setup([flash, title]);
  assert.equal(bridge.pick({ clientX: 5, clientY: 5 }, flash), title);
});

test("CP-pick: an empty visible backdrop loses to the content under the click", () => {
  const blob = fake("blob", { w: 1080, h: 1920 });
  const icon = fake("icon", { w: 60, h: 60 });
  const bridge = setup([blob, icon]);
  assert.equal(bridge.pick({ clientX: 5, clientY: 5 }, blob), icon);
});

test("CP-pick: when only invisible or backdrop layers exist the fallback is kept", () => {
  const flash = fake("flash", { opacity: "0", w: 1080, h: 1920 });
  const bridge = setup([flash]);
  assert.equal(bridge.pick({ clientX: 1, clientY: 1 }, flash), flash);
});
