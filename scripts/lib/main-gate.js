// Parte do pre-commit que mantém o main livre para merge (EP-36.07): lê o estado do git e aplica as regras.
const { spawnSync } = require("child_process");
const { commitProblems } = require("../../tools/lib/main-guard/rules");
const { inspect } = require("../../tools/lib/main-guard/checkout");

function mainProblems(root, env = process.env) {
  // Aqui o git roda com as variáveis do hook: o índice em uso é o do commit.
  const read = (args) => spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout || "";
  const files = read(["diff", "--cached", "--name-only", "--no-renames", "-z"]).split("\0").filter(Boolean);
  const addedTo = read(["diff", "--cached", "--numstat", "--no-renames", "-z"]).split("\0").filter(Boolean)
    .map((line) => line.split("\t")).filter(([added]) => Number(added) > 0).map(([, , file]) => file);
  const branch = read(["symbolic-ref", "--short", "-q", "HEAD"]).trim();
  const merging = Boolean(inspect(root)?.merging);
  return commitProblems({ branch, merging, files, addedTo, env });
}

module.exports = { mainProblems };
