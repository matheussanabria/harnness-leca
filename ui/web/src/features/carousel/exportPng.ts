// PNG export of a slide in the browser. html-to-image 1.11.11 (MIT, the same file the Carrossel MVP used) is loaded on
// first use from /js/vendor, and the slide fonts come from /fonts/carrossel/fonts.css, injected once and handed to
// html-to-image as `fontEmbedCSS` so it never walks the shell's cross-origin stylesheets (Font Awesome from the CDN).
// That CSS goes as-is into the SVG it rasterizes, where external URLs never load, so the fonts go in as data URLs.
import { paintSlide, type RenderOptions, slideHeight, slideWidth } from "./render.ts";
import { exportSize } from "./templates.ts";
import type { CarouselData } from "./types.ts";

const LIB_URL = "/js/vendor/html-to-image-1.11.11/html-to-image.js";
const FONTS_URL = "/fonts/carrossel/fonts.css";

interface HtmlToImage {
  toPng(node: HTMLElement, options: Record<string, unknown>): Promise<string>;
  toBlob(node: HTMLElement, options: Record<string, unknown>): Promise<Blob | null>;
}

let libPromise: Promise<HtmlToImage> | null = null;
let fontsPromise: Promise<string> | null = null;
let embedPromise: Promise<string> | null = null;

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The slide @font-face rules with every font file inlined as a data URL (built once per page). */
function embeddedFonts(): Promise<string> {
  embedPromise ??= loadSlideFonts()
    .then(async (css) => {
      const urls = [...new Set([...css.matchAll(/url\((\/fonts\/carrossel\/[^)]+)\)/g)].map((m) => m[1] as string))];
      const inlined = await Promise.all(
        urls.map(async (url) => [url, await toDataUrl(await (await fetch(url)).blob())] as const),
      );
      return inlined.reduce((text, [url, data]) => text.split(`url(${url})`).join(`url(${data})`), css);
    })
    .catch((error) => {
      embedPromise = null;
      throw error;
    });
  return embedPromise;
}

function loadLib(): Promise<HtmlToImage> {
  libPromise ??= new Promise<HtmlToImage>((resolve, reject) => {
    const existing = (window as unknown as { htmlToImage?: HtmlToImage }).htmlToImage;
    if (existing) return resolve(existing);
    const script = document.createElement("script");
    script.src = LIB_URL;
    script.onload = () => {
      const lib = (window as unknown as { htmlToImage?: HtmlToImage }).htmlToImage;
      lib ? resolve(lib) : reject(new Error("html-to-image não carregou."));
    };
    script.onerror = () => {
      libPromise = null;
      reject(new Error("Falha ao baixar o html-to-image."));
    };
    document.head.appendChild(script);
  });
  return libPromise;
}

/** Injects the slide @font-face rules (absolute URLs) once and returns their text. */
export function loadSlideFonts(): Promise<string> {
  fontsPromise ??= fetch(FONTS_URL)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`fonts.css ${r.status}`))))
    .then((css) => {
      const absolute = css.replace(/url\(([^)'"]+)\)/g, (_m, file: string) => `url(/fonts/carrossel/${file.trim()})`);
      const style = document.createElement("style");
      style.dataset.carouselFonts = "";
      style.textContent = absolute;
      document.head.appendChild(style);
      return absolute;
    })
    .catch((error) => {
      fontsPromise = null;
      throw error;
    });
  return fontsPromise;
}

/** Renders slide `i` off screen at `quality` (1 standard, 2 maximum, 0.5 preview) of its destination's export size. */
export async function slidePng(
  data: CarouselData,
  i: number,
  pixelRatio: number,
  render: RenderOptions,
  as: "dataurl",
): Promise<string>;
export async function slidePng(
  data: CarouselData,
  i: number,
  pixelRatio: number,
  render: RenderOptions,
  as: "blob",
): Promise<Blob>;
export async function slidePng(
  data: CarouselData,
  i: number,
  pixelRatio: number,
  render: RenderOptions,
  as: "dataurl" | "blob",
): Promise<string | Blob> {
  const [lib, fontEmbedCSS] = await Promise.all([loadLib(), embeddedFonts()]);
  await document.fonts.ready;
  const box = document.createElement("div");
  box.className = "carousel-export-box";
  box.style.cssText = "position:fixed;left:-20000px;top:0;";
  const el = paintSlide(document.createElement("div"), data, i, { ...render, editable: false });
  box.appendChild(el);
  document.body.appendChild(box);
  try {
    await Promise.all([document.fonts.load("900 20px 'Carrossel FA'"), document.fonts.load("400 20px 'Carrossel FA'")]);
    const options = {
      width: slideWidth(data),
      height: slideHeight(data),
      pixelRatio: exportSize(data.meta, pixelRatio).w / slideWidth(data),
      cacheBust: false,
      skipAutoScale: true,
      fontEmbedCSS,
    };
    if (as === "dataurl") return await lib.toPng(el, options);
    const blob = await lib.toBlob(el, options);
    if (!blob) throw new Error("O navegador não gerou o PNG.");
    return blob;
  } finally {
    box.remove();
  }
}
