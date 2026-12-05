// @ts-check
// Funções de texto usadas pelos importadores para montar nomes de arquivo e blocos do .md.
const { MAX_IO } = require("./limits");

// "Olá, Mundo!" -> "ola-mundo": minúsculas, sem acento, só [a-z0-9-], até 60 caracteres. Vazio vira "sem-titulo".
const slugify = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "sem-titulo";

// Corta entradas/resultados de ferramenta longos, avisando quantos caracteres ficaram de fora.
const clip = (s) => {
  s = String(s ?? "").trim();
  return s.length > MAX_IO ? `${s.slice(0, MAX_IO)}\n… (+${s.length - MAX_IO} caracteres)` : s;
};

// Linhas ":::" no conteúdo fechariam o bloco (:::tool, :::thinking) antes da hora: um espaço de largura zero as desarma.
const safe = (s) => clip(s).replace(/^:::/gm, "::​:");

// Short chat title from the first user message: drops the project context the engines prepend
// ("...Pergunta do usuário: <text>"), pasted-content tags and system blocks, keeps the first sentence,
// and cuts at a word boundary (max characters, with an ellipsis).
const titleFrom = (text, max = 60) => {
  let t = String(text || "");
  const mark = t.lastIndexOf("Pergunta do usuário:");
  if (mark >= 0) t = t.slice(mark + "Pergunta do usuário:".length);
  t = t.replace(/<(?:system-reminder|pasted_content)[^>]*>[\s\S]*?<\/(?:system-reminder|pasted_content)[^>]*>/g, " ").replace(/<\/?[a-z_-]+[^>]*>/gi, " ")
    .replace(/[#*`>_]+/g, " ").replace(/^[\s\-:]+/, "").replace(/\s+/g, " ").trim();
  const sentence = t.match(/^(.{12,}?[.!?])(\s|$)/);
  if (sentence) t = sentence[1];
  if (t.length > max) {
    const cut = t.slice(0, max);
    t = `${cut.slice(0, Math.max(cut.lastIndexOf(" "), Math.floor(max / 2))).trim()}…`;
  }
  return t;
};

module.exports = { slugify, clip, safe, titleFrom };
