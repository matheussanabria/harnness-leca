// What each flow export produces (EP-21.08, CP-09). Pure: the PNG rasterizer is injected (it needs a browser).
// The SVG comes from the model, so it always matches the document; the JSON is the `flow@1` payload as stored.
import { standaloneSvg } from "../diagram/svg.ts";
import { safeFileName } from "../export/fileName.ts";
import { flowToSvg } from "./toSvg.ts";
import type { FlowData } from "./types.ts";

export type FlowExportKind = "svg" | "png" | "json";

export interface FlowExportInput {
  title: string;
  data: FlowData;
  dark: boolean;
}

export type FlowExportOutput = { ok: true; fileName: string; blob: Blob } | { ok: false; message: string };

export async function buildFlowExport(
  kind: FlowExportKind,
  input: FlowExportInput,
  rasterize: (svg: string) => Promise<Blob>,
): Promise<FlowExportOutput> {
  if (kind === "json") {
    const blob = new Blob([`${JSON.stringify(input.data, null, 2)}\n`], { type: "application/json;charset=utf-8" });
    return { ok: true, fileName: safeFileName(input.title, "json", "fluxo"), blob };
  }
  if (input.data.graph.nodes.length === 0) {
    return { ok: false, message: "Nada para exportar: o fluxo está vazio." };
  }
  const svg = flowToSvg(input.data, { dark: input.dark });
  if (kind === "svg") {
    return {
      ok: true,
      fileName: safeFileName(input.title, "svg", "fluxo"),
      blob: new Blob([standaloneSvg(svg)], { type: "image/svg+xml;charset=utf-8" }),
    };
  }
  return { ok: true, fileName: safeFileName(input.title, "png", "fluxo"), blob: await rasterize(svg) };
}
