// @ts-check
// EP-26.02: schema (version 1) of the business profile that feeds carousels and landing pages.
const { FORMAT_RULES, SECRET_RULES } = require("../../../../tools/lib/redact");

const PLACEHOLDER_RE = /^\[[^\]]{1,80}\]$/;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const MAX_TEXT = 500;
const MAX_LONG_TEXT = 1000;
const MAX_ITEMS = { catalogo: 200, secoes: 12, inclui: 20, variacoes: 8 };
// Only the generic assignment rule (the last one) joins the format rules; PII rules are deliberately left out.
const SECRET_CHECKS = [...FORMAT_RULES, SECRET_RULES[SECRET_RULES.length - 1]];

const PROFILE_TEMPLATE = {
  versao: 1,
  negocio: { nome: "[Nome do negócio]", nicho: "[nicho]", cidade: "[Cidade, UF]", whatsapp: "[55DDDNUMERO]", instagram: "[@perfil]" },
  marca: {
    tom_de_voz: "[ex.: acolhedor, simples, sem gíria]",
    cores: { principal: "[#rrggbb]", apoio: "[#rrggbb]" },
    fontes: { titulo: "[nome]", texto: "[nome]" },
  },
  dor: {
    resumo: "[o que incomoda, nas palavras do dono]",
    como_controla_hoje: "[papel, planilha, memória]",
    ultimo_episodio: "[o que aconteceu da última vez]",
  },
  termos: { produto: "[como ele chama]", venda: "[venda ou pedido]", cliente: "[cliente ou freguês]" },
  landing: { promessa: "[uma frase]", cta: "[ex.: Peça pelo WhatsApp]" },
  oferta: { teste_dias: 14, preco_mensal: "[a definir]", inclui: ["[item]"] },
};

class Refusal extends Error {
  /**
   * @param {string} field
   * @param {string} message
   * @param {boolean} [secret]
   */
  constructor(field, message, secret = false) {
    super(message);
    this.field = field;
    this.secret = secret;
  }
}

/** @param {unknown} v */
const isPlaceholder = (v) => typeof v === "string" && PLACEHOLDER_RE.test(v.trim());
/** @param {unknown} v */
const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/**
 * @param {string} path
 * @param {unknown} value
 * @param {number} [max]
 * @returns {string}
 */
function text(path, value, max = MAX_TEXT) {
  if (typeof value !== "string") throw new Refusal(path, `O campo ${path} deve ser um texto.`);
  const out = value.trim();
  if (out.length > max) throw new Refusal(path, `O campo ${path} passa de ${max} caracteres.`);
  for (const [re] of SECRET_CHECKS) {
    if (new RegExp(re.source, re.flags.replace("g", "")).test(out)) {
      throw new Refusal(path, `O campo ${path} parece conter uma credencial; remova o segredo.`, true);
    }
  }
  return out;
}

/** @type {Record<string, (path: string, value: unknown) => unknown>} */
const KINDS = {
  text: (p, v) => text(p, v),
  long: (p, v) => text(p, v, MAX_LONG_TEXT),
  color: (p, v) => {
    const s = text(p, v);
    if (isPlaceholder(s)) return s;
    if (!COLOR_RE.test(s)) throw new Refusal(p, `O campo ${p} deve ser uma cor #rrggbb.`);
    return s.toLowerCase();
  },
  number: (p, v) => {
    if (isPlaceholder(v)) return text(p, v);
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Refusal(p, `O campo ${p} deve ser um número maior ou igual a zero.`);
    return v;
  },
  days: (p, v) => {
    if (isPlaceholder(v)) return text(p, v);
    if (!Number.isInteger(v) || /** @type {number} */ (v) < 0 || /** @type {number} */ (v) > 365) {
      throw new Refusal(p, `O campo ${p} deve ser um inteiro de 0 a 365.`);
    }
    return v;
  },
  price: (p, v) => (typeof v === "number" ? KINDS.number(p, v) : text(p, v)),
};

/**
 * Spec node: a kind name, { list: kind|spec, max }, or an object of nested specs.
 * @type {Record<string, any>}
 */
const SPEC = {
  negocio: { nome: "text", nicho: "text", cidade: "text", whatsapp: "text", instagram: "text" },
  marca: {
    tom_de_voz: "text",
    cores: { principal: "color", apoio: "color" },
    fontes: { titulo: "text", texto: "text" },
    logo: "text",
    // EP-26.12: extra brand kits of the same business, picked in the carousel editor.
    variacoes: {
      list: { nome: "text", cores: { principal: "color", apoio: "color" }, fontes: { titulo: "text", texto: "text" } },
      max: MAX_ITEMS.variacoes,
    },
  },
  dor: { resumo: "long", como_controla_hoje: "text", ultimo_episodio: "text" },
  catalogo: {
    list: { nome: "text", categoria: "text", unidade: "text", preco: "number", estoque_inicial: "number", foto: "text" },
    max: MAX_ITEMS.catalogo,
  },
  termos: { produto: "text", venda: "text", cliente: "text" },
  landing: { promessa: "text", cta: "text", secoes: { list: "text", max: MAX_ITEMS.secoes } },
  oferta: { teste_dias: "days", preco_mensal: "price", inclui: { list: "text", max: MAX_ITEMS.inclui } },
};

/**
 * @param {string} path
 * @param {any} spec
 * @param {unknown} value
 * @returns {unknown}
 */
function walk(path, spec, value) {
  if (typeof spec === "string") return KINDS[spec](path, value);
  if (spec.list) {
    if (!Array.isArray(value)) throw new Refusal(path, `O campo ${path} deve ser uma lista.`);
    if (value.length > spec.max) throw new Refusal(path, `O campo ${path} aceita no máximo ${spec.max} itens.`);
    return value.map((item, i) => walk(`${path}[${i}]`, spec.list, item));
  }
  if (!isObject(value)) throw new Refusal(path, `O campo ${path} deve ser um objeto.`);
  const obj = /** @type {Record<string, unknown>} */ (value);
  for (const key of Object.keys(obj)) {
    if (!(key in spec)) throw new Refusal(`${path}.${key}`, `O campo ${path}.${key} não existe no perfil.`);
  }
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const key of Object.keys(obj)) out[key] = walk(`${path}.${key}`, spec[key], obj[key]);
  return out;
}

/**
 * @param {unknown} input
 * @returns {{ ok: true, profile: Record<string, any> } | { ok: false, field: string, error: string, secret: boolean }}
 */
function validateProfile(input) {
  try {
    if (!isObject(input)) throw new Refusal("profile", "O perfil deve ser um objeto.");
    const obj = /** @type {Record<string, unknown>} */ (input);
    if (obj.versao !== 1) throw new Refusal("versao", "O campo versao deve ser 1.");
    /** @type {Record<string, any>} */
    const profile = { versao: 1 };
    for (const key of Object.keys(obj)) {
      if (key === "versao") continue;
      if (!(key in SPEC)) throw new Refusal(key, `O campo ${key} não existe no perfil.`);
      profile[key] = walk(key, SPEC[key], obj[key]);
    }
    return { ok: true, profile };
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, field: error.field, error: error.message, secret: error.secret };
    throw error;
  }
}

module.exports = { validateProfile, PROFILE_TEMPLATE, PLACEHOLDER_RE };
