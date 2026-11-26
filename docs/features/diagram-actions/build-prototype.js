// Regenerates docs/features/diagram-actions/prototype-logic/*.js from ui/web/src/features/diagram/actions/*.ts, so the
// prototype shows exactly what the final panel will do (messages, explanations, errors). One file per module keeps every
// file small; 03-prototype.html loads them in order as classic scripts, so it opens straight from the disk.
// Run: node docs/features/diagram-actions/build-prototype.js
const fs = require("node:fs");
const path = require("node:path");
const { stripTypeScriptTypes } = require("node:module");

const SRC = path.join(__dirname, "..", "..", "..", "ui", "web", "src", "features", "diagram", "actions");
const OUT = path.join(__dirname, "prototype-logic");
const ORDER = ["types", "text", "sequence", "er", "catalog", "index"];

function convert(name) {
  let code = stripTypeScriptTypes(fs.readFileSync(path.join(SRC, `${name}.ts`), "utf8"));
  code = code.replace(/^import\s*\{([^}]*)\}\s*from\s*"\.\/(\w+)\.ts";?/gm, (_, names, mod) => {
    const list = names.split(",").map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/\s+as\s+/, ": "));
    return list.length ? `const { ${list.join(", ")} } = __m.${mod};` : "";
  });
  const exported = [...code.matchAll(/^export\s+(?:const|function)\s+(\w+)/gm)].map((m) => m[1]);
  code = code.replace(/^export\s+(?=const|function)/gm, "");
  const tail = name === "index" ? "\nwindow.Actions = __m.index;" : "";
  return `// Generated from ui/web/src/features/diagram/actions/${name}.ts by build-prototype.js. Do not edit.\nwindow.__m = window.__m || {};\n__m.${name} = (() => {\n${code}\nreturn { ${exported.join(", ")} };\n})();${tail}\n`;
}

fs.mkdirSync(OUT, { recursive: true });
for (const name of ORDER) fs.writeFileSync(path.join(OUT, `${name}.js`), convert(name));
const tags = ORDER.map((name) => `<script src="prototype-logic/${name}.js"></script>`).join("\n");
const html = fs.readFileSync(path.join(__dirname, "03-prototype.html"), "utf8");
const next = html.replace(/<!--LOGIC-START-->[\s\S]*?<!--LOGIC-END-->/, () => `<!--LOGIC-START-->\n${tags}\n<!--LOGIC-END-->`);
if (next === html && !html.includes("LOGIC-START")) throw new Error("marker not found in 03-prototype.html");
fs.writeFileSync(path.join(__dirname, "03-prototype.html"), next);
console.log(`prototype-logic: ${ORDER.length} files written`);