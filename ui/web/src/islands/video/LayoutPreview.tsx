// Schematic of the vertical video with the layout and the facecam window (EP-37.06): not the real picture.
import type { Facecam } from "../../features/video/clips-model.ts";
import type { Layout } from "../../features/video/layout.ts";

const RADIUS = { rect: "0", rounded: "12%", circle: "50%" } as const;

export function LayoutPreview({ layout, cam }: { layout: Layout; cam: Facecam | null }) {
  const corner = cam?.corner ?? "tr";
  const width = `${(cam?.size ?? 0.28) * 100}%`;
  const window = cam && (
    <span
      className="vce-prev-cam"
      style={{
        width,
        aspectRatio: cam.shape === "circle" ? "1" : `${cam.w * 16} / ${cam.h * 9}`,
        borderRadius: RADIUS[cam.shape ?? "rounded"],
        border: `${Math.max(0, (cam.borderWidth ?? 3) / 2)}px solid ${cam.borderColor ?? "#ffffff"}`,
        [corner.startsWith("t") ? "top" : "bottom"]: "2%",
        [corner.endsWith("r") ? "right" : "left"]: "4%",
      }}
    />
  );
  return (
    <div
      className="vce-prev"
      role="img"
      aria-label={`Como o vertical fica: ${layout === "fit" ? "jogo inteiro com faixas" : "quadro"}${cam ? " e facecam pequena" : ""}`}
    >
      {layout === "fit" ? <span className="vce-prev-fit" /> : <span className="vce-prev-frame" />}
      {window}
    </div>
  );
}
