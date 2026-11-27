#!/usr/bin/env node
// @ts-check
// Chat manager CLI: see which chats sit in which project, get a destination suggestion and move chats.
//   node tools/chats.js list [--project <slug>] [--limit n]
//   node tools/chats.js suggest --project <slug> [--limit n] [--all]   (default: only chats with a suggestion)
//   node tools/chats.js move --from <slug> --to <slug> --file <name.md> [--dry-run]
// The database follows when it exists; --no-db moves files only.
const path = require("path");
const { opt, flag, CliError, runAsScript } = require("./lib/cli");
const { listProjects, listChats } = require("./lib/chat-manager/inventory");
const { createSuggester } = require("./lib/chat-manager/suggest");
const { moveChat, MoveError } = require("./lib/chat-manager/move");

/** @returns {any|null} chat repository, or null when the store is off or unavailable */
function openRepo() {
  if (process.env.HARNESS_CHAT_STORE === "file") return null;
  try {
    const { getDb } = require("../ui/server/db/connection");
    return require("../ui/server/db/repos/chat.repo").createChatRepo(getDb());
  } catch {
    return null;
  }
}

function run(argv, io = console, { projectsDir = process.env.HARNESS_PROJECTS_DIR || path.resolve(__dirname, "..", "projects"), repo } = {}) {
  const cmd = argv[0];
  const project = opt("project", argv);
  const limit = Number(opt("limit", argv) || 50);

  if (cmd === "list") {
    if (!project) {
      for (const slug of listProjects(projectsDir)) io.log(`${String(listChats(projectsDir, slug).length).padStart(5)}  ${slug}`);
      return;
    }
    for (const c of listChats(projectsDir, project).slice(0, limit)) io.log(`${(c.end || c.start).slice(0, 10)}  ${c.agent.padEnd(8)} ${c.file}  | ${c.title}`);
    return;
  }

  if (cmd === "suggest") {
    if (!project) throw new CliError("Uso: node tools/chats.js suggest --project <slug> [--limit n] [--all]");
    const suggester = createSuggester(projectsDir);
    let shown = 0;
    for (const c of listChats(projectsDir, project)) {
      const s = suggester.suggest(project, c.file, c.title);
      if (!s.suggested && !flag("all", argv)) continue;
      if (shown++ >= limit) break;
      const top = s.ranked.map((r) => `${r.project} ${r.score}`).join(", ");
      io.log(`${s.suggested ? `-> ${s.suggested}` : "ok"}  [atual ${s.current}]  ${c.file}  | ${c.title}\n      ${top}`);
    }
    io.log(shown ? `\n${shown} conversa(s). Para mover: node tools/chats.js move --from ${project} --to <slug> --file <arquivo>` : "Nenhuma conversa com sugestão de troca.");
    return;
  }

  if (cmd === "move") {
    const [from, to, file] = [opt("from", argv), opt("to", argv), opt("file", argv)];
    if (!from || !to || !file) throw new CliError("Uso: node tools/chats.js move --from <slug> --to <slug> --file <arquivo.md> [--dry-run] [--no-db]");
    try {
      const dryRun = flag("dry-run", argv);
      const r = moveChat({ projectsDir, from, to, file, repo: flag("no-db", argv) ? null : (repo === undefined ? openRepo() : repo), dryRun });
      io.log(`${dryRun ? "[dry-run] " : ""}${from}/chats/${file} -> ${to}/chats/${r.newFile}${r.conversation ? " (banco atualizado)" : ""}`);
    } catch (error) {
      if (error instanceof MoveError) throw new CliError(error.message);
      throw error;
    }
    return;
  }

  throw new CliError("Uso: node tools/chats.js list | suggest | move  (veja o cabeçalho do arquivo)");
}

module.exports = { run };
if (require.main === module) runAsScript(run);
