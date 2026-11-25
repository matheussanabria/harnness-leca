// Brand kit for the "marca" template (EP-26.02): turns the business profile colours and fonts into a slide palette
// whose text always passes WCAG contrast, whatever colours the brand uses. Pure: no DOM, no fetch.
import type { BrandPalette, BrandTone, CarouselData } from "./types.ts";

/** Slide fonts shipped in ui/public/fonts/carrossel; any other name falls back. */
export const LOCAL_FONTS = Object.freeze([
  "Archivo Black",
  "Inter",
  "JetBrains Mono",
  "Oswald",
  "Playfair Display",
  "Space Grotesk",
]);
export const DEFAULT_COLORS = Object.freeze({ principal: "#ff5a1f", apoio: "#3e4152" });
const DEFAULT_FONTS = Object.freeze({ titulo: "Archivo Black", texto: "Inter" });
export const TEXT_CONTRAST = 4.5;
const BODY_CONTRAST = 7;
const HEX6 = /^#[0-9a-f]{6}$/i;

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb): string =>
  `#${rgb
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** Linear blend of two #rrggbb colours; t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => (x[i] as number) + ((y[i] as number) - (x[i] as number)) * t) as Rgb);
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Moves `fg` towards black or white (whichever contrasts with `bg`) until the ratio reaches `min`. */
export function ensureContrast(fg: string, bg: string, min = TEXT_CONTRAST): string {
  if (contrast(fg, bg) >= min) return fg.toLowerCase();
  const target = luminance(bg) > 0.18 ? "#000000" : "#ffffff";
  for (let t = 0.05; t < 1; t += 0.05) {
    const candidate = mix(fg, target, t);
    if (contrast(candidate, bg) >= min) return candidate;
  }
  return target;
}

/** Darkens (or lightens) `base` step by step until white (or near black) text reaches `min` on it. */
function backgroundFor(base: string, text: string, min: number): string {
  const towards = text === "#ffffff" ? "#000000" : "#ffffff";
  for (let t = 0; t <= 1; t += 0.05) {
    const candidate = mix(base, towards, t);
    if (contrast(text, candidate) >= min) return candidate;
  }
  return towards;
}

function tone(bg: string, fg: string): BrandTone {
  return { bg, fg, fg2: ensureContrast(mix(fg, bg, 0.3), bg, TEXT_CONTRAST) };
}

/** Light and dark slide tones from the support colour, both readable. */
export function paletteFrom(apoio: string, principal: string, fonts: { titulo: string; texto: string }): BrandPalette {
  const escuroBg = backgroundFor(apoio, "#ffffff", BODY_CONTRAST);
  const claroBg = backgroundFor(mix(apoio, "#ffffff", 0.9), "#1a1a1a", BODY_CONTRAST);
  const claroFg = ensureContrast(mix(apoio, "#000000", 0.8), claroBg, BODY_CONTRAST);
  return {
    claro: tone(claroBg, claroFg),
    escuro: tone(escuroBg, "#ffffff"),
    hl: ensureContrast(principal, escuroBg),
    hlClaro: ensureContrast(principal, claroBg),
    ft: fonts.titulo,
    fb: fonts.texto,
  };
}

/** Local font matching `name` (case-insensitive), or null. */
export function localFont(name: unknown): string | null {
  const wanted = typeof name === "string" ? name.trim().toLowerCase() : "";
  return LOCAL_FONTS.find((f) => f.toLowerCase() === wanted) ?? null;
}

const color = (v: unknown): string | null =>
  typeof v === "string" && HEX6.test(v.trim()) ? v.trim().toLowerCase() : null;
const at = (o: unknown, key: string): unknown =>
  o && typeof o === "object" ? (o as Record<string, unknown>)[key] : undefined;

export interface BrandKit {
  paleta: BrandPalette;
  warnings: string[];
}

/** Brand kit from a business profile (perfil-negocio.json); placeholders and unknown fonts fall back with a warning. */
export function brandFromProfile(profile: unknown): BrandKit {
  const marca = at(profile, "marca");
  const warnings: string[] = [];
  const principal = color(at(at(marca, "cores"), "principal"));
  const apoio = color(at(at(marca, "cores"), "apoio"));
  if (!principal) warnings.push("Cor principal ausente no perfil: usei o laranja padrão.");
  if (!apoio) warnings.push("Cor de apoio ausente no perfil: usei o grafite padrão.");
  const fonts: { titulo: string; texto: string } = { ...DEFAULT_FONTS };
  for (const key of ["titulo", "texto"] as const) {
    const asked = at(at(marca, "fontes"), key);
    const found = localFont(asked);
    if (found) fonts[key] = found;
    else if (typeof asked === "string" && asked && !asked.startsWith("["))
      warnings.push(`Fonte "${asked}" não está disponível nos slides: usei ${fonts[key]}.`);
  }
  const paleta = paletteFrom(apoio ?? DEFAULT_COLORS.apoio, principal ?? DEFAULT_COLORS.principal, fonts);
  return { paleta, warnings };
}

export interface BrandOption {
  id: string;
  nome: string;
  /** Same shape as profile.marca: cores and fontes. */
  spec: unknown;
}

/** The main brand of the profile plus its variations (EP-26.12), in the order they were saved. */
export function brandOptions(profile: unknown): BrandOption[] {
  const marca = at(profile, "marca");
  const extra = at(marca, "variacoes");
  const list = Array.isArray(extra) ? extra : [];
  return [
    { id: "principal", nome: "Marca principal", spec: marca },
    ...list.map((v, i) => {
      const nome = at(v, "nome");
      return { id: `v${i}`, nome: typeof nome === "string" && nome.trim() ? nome.trim() : `Marca ${i + 2}`, spec: v };
    }),
  ];
}

/** Brand kit of one option, with the same contrast rules as the main brand. */
export const brandFromOption = (option: BrandOption): BrandKit => brandFromProfile({ marca: option.spec });

/** Applies a brand kit: template "marca", palette and its contrast-safe highlights. */
export function applyBrand(data: CarouselData, paleta: BrandPalette): CarouselData {
  const meta = { ...data.meta, template: "marca", paleta, destaque: paleta.hl, destaqueClaro: paleta.hlClaro };
  return { ...data, meta };
}

/** Stored palette check: six-digit colours and local fonts only, else undefined (the template defaults apply). */
export function normalizePalette(raw: unknown): BrandPalette | undefined {
  const toneOf = (t: unknown): BrandTone | null => {
    const [bg, fg, fg2] = [color(at(t, "bg")), color(at(t, "fg")), color(at(t, "fg2"))];
    return bg && fg && fg2 ? { bg, fg, fg2 } : null;
  };
  const claro = toneOf(at(raw, "claro"));
  const escuro = toneOf(at(raw, "escuro"));
  const [hl, hlClaro] = [color(at(raw, "hl")), color(at(raw, "hlClaro"))];
  const ft = localFont(at(raw, "ft"));
  const fb = localFont(at(raw, "fb"));
  return claro && escuro && hl && hlClaro && ft && fb ? { claro, escuro, hl, hlClaro, ft, fb } : undefined;
}
