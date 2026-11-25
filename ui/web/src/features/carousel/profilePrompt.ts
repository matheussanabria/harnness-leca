// Short business-profile summary for the carousel chat prompt (EP-26.02). Placeholders ("[a confirmar]") and empty
// fields are left out, so the writer never sees a field it could mistake for a fact. Pure: no DOM, no fetch.

export const PROFILE_PROMPT_MAX = 1200;
const PLACEHOLDER = /^\[[^\]]*\]$/;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});

/** A real value: non-empty text or number, never a placeholder. */
function real(v: unknown, max = 160): string {
  const text = typeof v === "number" && Number.isFinite(v) ? String(v) : typeof v === "string" ? v.trim() : "";
  if (!text || PLACEHOLDER.test(text)) return "";
  return text.replace(/\s+/g, " ").slice(0, max);
}

function line(label: string, ...values: string[]): string {
  const parts = values.filter(Boolean);
  return parts.length ? `- ${label}: ${parts.join("; ")}` : "";
}

/** The summary, or "" when the profile has nothing real to say. */
export function profilePrompt(profile: unknown): string {
  const p = obj(profile);
  const negocio = obj(p.negocio);
  const marca = obj(p.marca);
  const dor = obj(p.dor);
  const termos = obj(p.termos);
  const landing = obj(p.landing);
  const oferta = obj(p.oferta);
  const terms = ["produto", "venda", "cliente"]
    .map((k) => (real(termos[k]) ? `${k} = "${real(termos[k], 40)}"` : ""))
    .filter(Boolean)
    .join(", ");
  const inclui = Array.isArray(oferta.inclui)
    ? oferta.inclui
        .map((v) => real(v, 60))
        .filter(Boolean)
        .join(", ")
    : "";
  const teste = real(oferta.teste_dias) ? `teste de ${real(oferta.teste_dias)} dias` : "";
  const lines = [
    line("Negócio", real(negocio.nome, 80), real(negocio.nicho, 80), real(negocio.cidade, 60)),
    line("Contato", real(negocio.instagram, 40), real(negocio.whatsapp, 20) ? "WhatsApp" : ""),
    line("Tom de voz", real(marca.tom_de_voz)),
    line("Palavras do cliente", terms),
    line(
      "Dor",
      real(dor.resumo, 300),
      real(dor.como_controla_hoje, 80) ? `hoje controla com ${real(dor.como_controla_hoje, 80)}` : "",
    ),
    line("Último episódio", real(dor.ultimo_episodio, 200)),
    line("Promessa", real(landing.promessa)),
    line("CTA preferido", real(landing.cta, 80)),
    line("Oferta", teste, inclui),
  ].filter(Boolean);
  if (!lines.length) return "";
  const head = "Perfil do negócio (use só o que está aqui; não invente número, prazo, preço nem depoimento):";
  return `${head}\n${lines.join("\n")}`.slice(0, PROFILE_PROMPT_MAX);
}
