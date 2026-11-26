// Generated from ui/web/src/features/diagram/actions/er.ts by build-prototype.js. Do not edit.
window.__m = window.__m || {};
__m.er = (() => {
// Actions of the entity-relationship diagram (EP-21.14): entity, attribute and relationship in plain language.

const { cleanSingleLine, endOfContent, entityToken, fromLines, insertLines, quoteLabel, stripAccents, toLines } = __m.text;
const { fail } = __m.types;

const ENT = String.raw`("[^"]+"|[A-Za-z_][\w-]*)`;
const RELATION = new RegExp(
  String.raw`^\s*${ENT}\s+(?:\|\||\|o|\}o|\}\|)(?:--|\.\.)(?:\|\||o\||o\{|\|\{)\s+${ENT}\s*:`,
);
const BLOCK_OPEN = new RegExp(String.raw`^\s*${ENT}\s*\{\s*$`);
const ALONE = new RegExp(String.raw`^\s*${ENT}\s*$`);
const KEYS = ["PK", "FK", "UK"];

const unquote = (token        )         => token.replace(/^"|"$/g, "").replace(/#quot;/g, '"');

/** Entities of the code (relationships, blocks and lone names), in order of appearance. */
function erEntities(text        )           {
  const names           = [];
  const add = (token                    ) => {
    const name = token ? unquote(token) : "";
    if (name && !names.includes(name)) names.push(name);
  };
  let inBlock = false;
  for (const line of toLines(text)) {
    if (inBlock) {
      inBlock = line.trim() !== "}";
      continue;
    }
    if (/^\s*erDiagram\b/.test(line)) continue;
    const relation = RELATION.exec(line);
    if (relation) {
      add(relation[1]);
      add(relation[2]);
      continue;
    }
    const block = BLOCK_OPEN.exec(line);
    if (block) {
      add(block[1]);
      inBlock = true;
      continue;
    }
    const alone = ALONE.exec(line);
    if (alone && !/^\s*(?:%%|title\b)/.test(line)) add(alone[1]);
  }
  return names;
}

/** Mermaid accepts no accents in attribute types and names: ç becomes c and anything else odd becomes _. */
function plainAttributeWord(word        )         {
  const ascii = stripAccents(word).replace(/[^A-Za-z0-9_\-[\]()]/g, "_");
  return /^[A-Za-z_*]/.test(ascii) ? ascii : `_${ascii}`;
}

                     
               
               
              
                  
                    
 

function attributeLine(a           )         {
  return `    ${a.type} ${a.name}${a.key ? ` ${a.key}` : ""}${a.comment ? ` ${a.comment}` : ""}`;
}

function makeAttribute(type        , name        , key        , comment        )                     {
  const t = plainAttributeWord(cleanSingleLine(type));
  const n = plainAttributeWord(cleanSingleLine(name));
  if (!cleanSingleLine(type) || !cleanSingleLine(name)) return "O atributo precisa de um tipo e de um nome.";
  const upper = key.toUpperCase();
  if (upper && !KEYS.includes(upper)) return "A chave deve ser PK, FK ou UK.";
  return {
    type: t,
    name: n,
    key: upper,
    comment: quoteLabel(comment.trim().replace(/^"(.*)"$/s, "$1")) ?? "",
    adjusted: t !== cleanSingleLine(type) || n !== cleanSingleLine(name),
  };
}

const ADJUSTED = " O nome foi ajustado (sem acentos nem espaços) porque o Mermaid não aceita acentos em atributos.";

function addEntity(text        , values                                  )               {
  const name = cleanSingleLine(values.name ?? "");
  if (!name) return fail("Digite o nome da entidade.");
  const known = erEntities(text);
  if (known.some((k) => k.toLowerCase() === name.toLowerCase())) return fail(`${name} já existe no diagrama.`);
  const attributes              = [];
  for (const [index, raw] of (values.attributes ?? "").split(/\r?\n/).entries()) {
    if (!raw.trim()) continue;
    const [type = "", word = "", ...rest] = cleanSingleLine(raw).split(" ");
    const key = KEYS.includes((rest[0] ?? "").toUpperCase()) ? (rest.shift()          ) : "";
    const made = makeAttribute(type, word, key, rest.join(" "));
    if (typeof made === "string")
      return fail(`Linha ${index + 1} dos atributos: ${made} Use: tipo nome [PK|FK|UK] [comentário].`);
    attributes.push(made);
  }
  const token = entityToken(name);
  const block = attributes.length ? [`  ${token} {`, ...attributes.map(attributeLine), "  }"] : [`  ${token}`];
  const lines = toLines(text);
  const { lines: out, changed } = insertLines(lines, endOfContent(lines), block);
  const quoted = token === name ? "" : " O nome foi colocado entre aspas porque tem espaço ou caractere especial.";
  const detail = attributes.length
    ? ` Entre as chaves ficam os atributos, um por linha: tipo, nome e, se houver, a chave.${attributes.some((a) => a.adjusted) ? ADJUSTED : ""}`
    : ' Sem chaves, é uma entidade sem atributos; use "Adicionar atributo" para completar.';
  return {
    ok: true,
    text: fromLines(out),
    changedLines: changed,
    explanation: `"${block[0]?.trim()}" declara a entidade ${name}.${quoted}${detail}`,
  };
}

function addAttribute(text        , values                                  )               {
  const entity = values.entity ?? "";
  if (!erEntities(text).includes(entity)) return fail("Escolha uma entidade que já está no diagrama.");
  const made = makeAttribute(values.type ?? "", values.name ?? "", values.key ?? "", values.comment ?? "");
  if (typeof made === "string") return fail(made);
  const lines = toLines(text);
  const open = lines.findIndex((l) => {
    const m = BLOCK_OPEN.exec(l);
    return m !== null && unquote(m[1]          ) === entity;
  });
  const line = attributeLine(made);
  if (open === -1) {
    const block = [`  ${entityToken(entity)} {`, line, "  }"];
    const { lines: out, changed } = insertLines(lines, endOfContent(lines), block);
    return {
      ok: true,
      text: fromLines(out),
      changedLines: changed,
      explanation: `${entity} só aparecia nas relações, então foi criado o bloco "${block[0]?.trim()}" com o atributo "${line.trim()}".${made.adjusted ? ADJUSTED : ""}`,
    };
  }
  const close = lines.findIndex((l, i) => i > open && l.trim() === "}");
  if (close === -1) return fail(`O bloco de ${entity} não tem a chave de fechamento: corrija o texto à mão.`);
  const dup = lines.slice(open + 1, close).some((l) => cleanSingleLine(l).split(" ")[1] === made.name);
  if (dup) return fail(`${entity} já tem um atributo chamado ${made.name}.`);
  const { lines: out, changed } = insertLines(lines, close, [line]);
  return {
    ok: true,
    text: fromLines(out),
    changedLines: changed,
    explanation: `"${line.trim()}" entra no bloco de ${entity}: tipo ${made.type}, nome ${made.name}${made.key ? `, chave ${made.key}` : ""}.${made.adjusted ? ADJUSTED : ""}`,
  };
}

const CARDINALITY = {
  one: { left: "||", right: "||", words: "exatamente um" },
  zeroOne: { left: "|o", right: "o|", words: "zero ou um" },
  zeroMany: { left: "}o", right: "o{", words: "zero ou mais" },
  oneMany: { left: "}|", right: "|{", words: "um ou mais" },
}         ;
                                            
const cardinality = (value                    )                     =>
  value && value in CARDINALITY ? (value               ) : null;

/** `perFrom`: how many `to` each `from` has (the symbol next to `to`); `perTo`: how many `from` each `to` has (next to `from`). */
function addRelationship(text        , values                                  )               {
  const entities = erEntities(text);
  const from = values.from ?? "";
  const to = values.to ?? "";
  if (!entities.includes(from) || !entities.includes(to))
    return fail("Escolha duas entidades que já estão no diagrama.");
  const perFrom = cardinality(values.perFrom);
  const perTo = cardinality(values.perTo);
  if (!perFrom || !perTo) return fail("Responda as duas perguntas de quantidade.");
  const label = quoteLabel(values.label ?? "");
  if (!label) return fail("Digite o que a relação significa, por exemplo: faz, possui, contém.");
  const strong = values.identifying !== "no";
  const symbol = `${CARDINALITY[perTo].left}${strong ? "--" : ".."}${CARDINALITY[perFrom].right}`;
  const lines = toLines(text);
  const line = `  ${entityToken(from)} ${symbol} ${entityToken(to)} : ${label}`;
  const { lines: out, changed } = insertLines(lines, endOfContent(lines), [line]);
  const reading = `Cada ${from} se relaciona com ${CARDINALITY[perFrom].words} ${to}, e cada ${to} com ${CARDINALITY[perTo].words} ${from}.`;
  const style = strong
    ? "A linha cheia (--) marca uma relação em que um depende do outro."
    : "A linha pontilhada (..) marca uma relação em que um não depende do outro.";
  return {
    ok: true,
    text: fromLines(out),
    changedLines: changed,
    explanation: `"${line.trim()}": ${reading} ${style} O rótulo ficou entre aspas, assim aceita acentos e espaços.`,
  };
}

return { erEntities, addEntity, addAttribute, CARDINALITY, addRelationship };
})();
