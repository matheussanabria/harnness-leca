// Schematic of the vertical video with the layout and the facecam window (EP-37.06): not the real picture.
import type { Facecam } from "../../features/video/clips-model.ts";
import { FRAME_SHARE } from "../../features/video/destinations.ts";

const RADIUS = { rect: "0", rounded: "12%", circle: "50%" } as const;

export function LayoutPreview({ view, cam }: { view: number; cam: Facecam | null }) {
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
      aria-label={`Como o vertical fica: ${Math.round(view * 100)}% da largura do jogo${view < 1 ? "" : ", com faixas"}${cam ? " e facecam pequena" : ""}`}
    >
      <span className="vce-prev-game" style={{ height: `${Math.min(1, FRAME_SHARE / view) * 100}%` }} />
      {window}
    </div>
  );
}
