// Generated from ui/web/src/features/diagram/actions/sequence.ts by build-prototype.js. Do not edit.
window.__m = window.__m || {};
__m.sequence = (() => {
// Actions of the sequence diagram (EP-21.14): participant, message, note and alt/loop blocks. Pure over the text.

const { cleanSingleLine, endOfContent, fromLines, identifier, insertLines, lastIndexWhere, toLines } = __m.text;
const { fail } = __m.types;

const ARROW = String.raw`(?:-->>|->>|-->|->|--x|-x|--\)|-\))`;
const MESSAGE = new RegExp(String.raw`^\s*([^\s:]+?)\s*${ARROW}[+-]?\s*([^\s:]+?)\s*:`);
const DECLARATION = /^\s*(participant|actor)\s+(\S+?)(?:\s+as\s+(.+?))?\s*$/;
const HEADER = /^sequenceDiagram\b/;
const BODY_LINE = new RegExp(String.raw`^\s*(?:Note\b|[^\s:]+?\s*${ARROW})`);

                              
             
                
 

/** Participants of the code: the declared ones, then any name that only appears in a message, in order of appearance. */
function sequenceParticipants(text        )                {
  const found                = [];
  const add = (id        , label = id) => {
    if (id && !found.some((p) => p.id === id)) found.push({ id, label });
  };
  for (const line of toLines(text)) {
    const declared = DECLARATION.exec(line);
    if (declared) {
      add(declared[2]          , (declared[3] || declared[2])          );
      continue;
    }
    const message = MESSAGE.exec(line);
    if (message) {
      add(message[1]          );
      add(message[2]          );
    }
  }
  return found;
}

const headerIndex = (lines          )         => lines.findIndex((l) => HEADER.test(l.trim()));

const ARROWS = {
  call: { code: "->>", how: "seta cheia: quem envia chama e espera" },
  reply: { code: "-->>", how: "seta tracejada: é uma resposta" },
  async: { code: "-)", how: "seta aberta: mensagem assíncrona, quem envia não espera" },
  fail: { code: "-x", how: "seta com xis: a mensagem se perde ou falha" },
}         ;

function addParticipant(text        , values                                  )               {
  const name = cleanSingleLine(values.name ?? "");
  if (!name) return fail("Digite o nome do participante.");
  const lines = toLines(text);
  const head = headerIndex(lines);
  if (head === -1) return fail("O texto não começa com sequenceDiagram.");
  const known = sequenceParticipants(text);
  const lower = name.toLowerCase();
  if (known.some((p) => p.id.toLowerCase() === lower || p.label.toLowerCase() === lower))
    return fail(`${name} já está no diagrama.`);
  const kind = values.kind === "actor" ? "actor" : "participant";
  const id = /^[A-Za-z_]\w*$/.test(name)
    ? name
    : identifier(
        name,
        known.map((p) => p.id),
      );
  const line = id === name ? `  ${kind} ${id}` : `  ${kind} ${id} as ${name}`;
  const lastDeclaration = lastIndexWhere(lines, (l) => DECLARATION.test(l));
  const { lines: out, changed } = insertLines(lines, (lastDeclaration === -1 ? head : lastDeclaration) + 1, [line]);
  const shape = kind === "actor" ? "um ator (o bonequinho)" : "um participante (a caixa)";
  const alias =
    id === name ? "" : ` O nome ${id} é o apelido usado nas setas; o texto depois de "as" é o que aparece no desenho.`;
  return {
    ok: true,
    text: fromLines(out),
    changedLines: changed,
    explanation: `"${line.trim()}" declara ${name} como ${shape}. Ele vira uma coluna do diagrama, depois das que já existiam.${alias}`,
  };
}

function pick(known               , id                    )                     {
  return known.find((p) => p.id === id) ?? null;
}

function addMessage(text        , values                                  )               {
  const known = sequenceParticipants(text);
  const from = pick(known, values.from);
  const to = pick(known, values.to);
  if (!from || !to) return fail("Escolha quem envia e quem recebe entre os participantes do diagrama.");
  // A semicolon ends a statement in Mermaid; its entity code keeps it as text.
  const label = cleanSingleLine(values.label ?? "").replace(/;/g, "#59;");
  if (!label) return fail("Digite o texto da mensagem.");
  const arrow =
    ARROWS[(values.arrow                       ) in ARROWS ? (values.arrow                       ) : "call"];
  const lines = toLines(text);
  const line = `  ${from.id}${arrow.code}${to.id}: ${label}`;
  const { lines: out, changed } = insertLines(lines, endOfContent(lines), [line]);
  return {
    ok: true,
    text: fromLines(out),
    changedLines: changed,
    explanation: `"${line.trim()}": ${arrow.how}. ${from.label} envia para ${to.label} a mensagem "${label}". A ordem das linhas é a ordem no tempo, de cima para baixo.`,
  };
}

function addNote(text        , values                                  )               {
  const known = sequenceParticipants(text);
  const a = pick(known, values.a);
  if (!a) return fail("Escolha o participante da nota.");
  const note = cleanSingleLine(values.text ?? "").replace(/;/g, "#59;");
  if (!note) return fail("Digite o texto da nota.");
  const side = values.side === "left" ? "left of" : values.side === "right" ? "right of" : "over";
  const b = side === "over" ? pick(known, values.b) : null;
  const target = b && b.id !== a.id ? `${a.id},${b.id}` : a.id;
  const lines = toLines(text);
  const line = `  Note ${side} ${target}: ${note}`;
  const { lines: out, changed } = insertLines(lines, endOfContent(lines), [line]);
  const where =
    side === "over"
      ? b && b.id !== a.id
        ? `sobre ${a.label} e ${b.label}, ocupando as duas colunas`
        : `sobre ${a.label}`
      : side === "left of"
        ? `à esquerda de ${a.label}`
        : `à direita de ${a.label}`;
  return {
    ok: true,
    text: fromLines(out),
    changedLines: changed,
    explanation: `"${line.trim()}": uma nota amarela ${where}, com o texto "${note}". Notas não são mensagens: servem para explicar.`,
  };
}

const BLOCKS = {
  loop: "repete os itens de dentro enquanto a condição valer",
  opt: "os itens de dentro só acontecem se a condição for verdadeira",
  par: "os itens de dentro acontecem ao mesmo tempo",
  alt: "mostra caminhos alternativos: o primeiro vale se a condição for verdadeira, o seguinte (else) nos outros casos",
}         ;

const OPENER = /^\s*(?:alt|loop|opt|par|critical|break|rect)\b/;
const CLOSER = /^\s*end\s*$/;

                
                
              
 

/**
 * The last `count` items of the diagram, from the end: a message, a note, or a whole block with everything inside it.
 * Blank lines and comments between items are skipped. `null` when there are not that many wrappable items.
 */
function lastItems(lines          , count        )                {
  const items         = [];
  let i = endOfContent(lines) - 1;
  while (items.length < count && i > headerIndex(lines)) {
    const line = lines[i]          ;
    if (line.trim() === "" || line.trim().startsWith("%%")) {
      i -= 1;
    } else if (CLOSER.test(line)) {
      let depth = 0;
      let j = i;
      for (; j > headerIndex(lines); j -= 1) {
        const inner = lines[j]          ;
        if (CLOSER.test(inner)) depth += 1;
        else if (OPENER.test(inner)) depth -= 1;
        if (depth === 0) break;
      }
      if (depth !== 0 || !OPENER.test(lines[j]          )) return null;
      items.unshift({ start: j, end: i });
      i = j - 1;
    } else if (BODY_LINE.test(line)) {
      items.unshift({ start: i, end: i });
      i -= 1;
    } else return null;
  }
  return items.length === count ? items : null;
}

/** Wraps the last `count` items of the diagram (messages, notes or whole blocks) in a block (alt, loop, opt, par). */
function wrapLast(text        , values                                  )               {
  const kind = (values.kind ?? "loop")                       ;
  if (!(kind in BLOCKS)) return fail("Escolha o tipo de bloco.");
  const label = cleanSingleLine(values.label ?? "").replace(/;/g, "#59;");
  if (!label) return fail("Digite a condição ou o nome do bloco.");
  const count = Number(values.count);
  if (!Number.isInteger(count) || count < 1 || count > 20)
    return fail("Diga quantos itens ficam dentro do bloco (de 1 a 20).");
  const lines = toLines(text);
  const items = lastItems(lines, count);
  if (!items)
    return fail(
      `Não há ${count} itens (mensagens, notas ou blocos) no fim do diagrama para envolver: reduza o número.`,
    );
  const first = (items[0]        ).start;
  const end = (items.at(-1)        ).end + 1;
  const inside = lines.slice(first, end).map((l) => (l.trim() ? `  ${l}` : l));
  const elseLabel = cleanSingleLine(values.elseLabel ?? "").replace(/;/g, "#59;");
  const elseCount = Number(values.elseCount);
  const split = kind === "alt" && elseLabel && Number.isInteger(elseCount) && elseCount >= 1 && elseCount < count;
  const cut = split ? (items[count - elseCount]        ).start - first : -1;
  const body = split ? [...inside.slice(0, cut), `  else ${elseLabel}`, ...inside.slice(cut)] : inside;
  const block = [`  ${kind} ${label}`, ...body, "  end"];
  const out = [...lines.slice(0, first), ...block, ...lines.slice(end)];
  const changed = block.map((_, i) => first + i + 1);
  const detail = split ? ` O "else ${elseLabel}" separa o segundo caminho.` : "";
  return {
    ok: true,
    text: fromLines(out),
    changedLines: changed,
    explanation: `"${kind} ${label}" abre um bloco que vai até o "end": ${BLOCKS[kind]}. Os ${count} últimos itens ficaram dentro, com recuo maior.${detail}`,
  };
}

return { sequenceParticipants, addParticipant, addMessage, addNote, wrapLast };
})();
