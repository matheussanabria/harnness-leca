// Export actions of the editor: one slide as PNG, every slide plus the roteiro as .zip, the roteiro as JSON and the
// feed preview images. One action at a time; `busy` names it for the bar, errors go to `onError`.
import { useCallback, useState } from "react";
import { slidePng } from "../../features/carousel/exportPng.ts";
import type { RenderOptions } from "../../features/carousel/render.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import { buildZip } from "../../features/carousel/zip.ts";
import { downloadBlob } from "../../features/export/download.ts";
import { safeFileName } from "../../features/export/fileName.ts";

export interface CarouselExport {
  busy: string;
  downloadSlide(data: CarouselData, i: number, quality: number): Promise<void>;
  downloadZip(data: CarouselData, quality: number): Promise<void>;
  downloadJson(data: CarouselData): void;
  feedImages(data: CarouselData): Promise<string[] | null>;
}

const baseName = (title: string): string => safeFileName(title, "x", "carrossel").slice(0, -2).toLowerCase();
const slideName = (title: string, i: number): string => `${baseName(title)}-${String(i + 1).padStart(2, "0")}.png`;
const jsonBlob = (data: CarouselData): Blob => new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });

export function useExport(title: string, render: RenderOptions, onError: (message: string) => void): CarouselExport {
  const [busy, setBusy] = useState("");

  const run = useCallback(
    async <T>(label: string, fn: () => Promise<T>): Promise<T | null> => {
      setBusy(label);
      try {
        return await fn();
      } catch (error) {
        onError(`Falhou: ${error instanceof Error ? error.message : String(error)}`);
        return null;
      } finally {
        setBusy("");
      }
    },
    [onError],
  );

  return {
    busy,
    downloadSlide: async (data, i, quality) => {
      await run("Gerando PNG...", async () =>
        downloadBlob(await slidePng(data, i, quality, render, "blob"), slideName(title, i)),
      );
    },
    downloadZip: async (data, quality) => {
      await run("Gerando o zip...", async () => {
        const entries = [];
        for (let i = 0; i < data.slides.length; i += 1) {
          const blob = await slidePng(data, i, quality, render, "blob");
          entries.push({ name: slideName(title, i), data: new Uint8Array(await blob.arrayBuffer()) });
        }
        entries.push({ name: `${baseName(title)}.json`, data: new Uint8Array(await jsonBlob(data).arrayBuffer()) });
        const zip = buildZip(entries);
        downloadBlob(new Blob([zip.buffer as ArrayBuffer], { type: "application/zip" }), `${baseName(title)}.zip`);
      });
    },
    downloadJson: (data) => downloadBlob(jsonBlob(data), `${baseName(title)}.json`),
    feedImages: (data) =>
      run("Montando a prévia...", async () => {
        const images: string[] = [];
        for (let i = 0; i < data.slides.length; i += 1) images.push(await slidePng(data, i, 0.5, render, "dataurl"));
        return images;
      }),
  };
}

/** Shrinks an image file to at most 2160 px on the longest side (JPEG 0.85), as the MVP did before storing it. */
export async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, 2160 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Imagem inválida."))), "image/jpeg", 0.85),
  );
}
