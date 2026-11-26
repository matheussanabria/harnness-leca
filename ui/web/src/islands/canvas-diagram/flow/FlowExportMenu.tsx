// "Exportar" menu of the flow: SVG, PNG and JSON (flow@1). The decisions live in features/flow/exportPlan.ts.
import { useState } from "react";
import { svgToPng } from "../../../features/diagram/exportRaster.ts";
import { buildFlowExport, type FlowExportInput, type FlowExportKind } from "../../../features/flow/exportPlan.ts";

const ITEMS: { kind: FlowExportKind; icon: string; label: string }[] = [
  { kind: "svg", icon: "fa-file-code", label: "SVG" },
  { kind: "png", icon: "fa-file-image", label: "PNG" },
  { kind: "json", icon: "fa-file-lines", label: "JSON (flow@1)" },
];

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FlowExportMenu({ input, onNote }: { input: () => FlowExportInput; onNote: (note: string) => void }) {
  const [open, setOpen] = useState(false);

  async function run(kind: FlowExportKind) {
    setOpen(false);
    try {
      const current = input();
      const result = await buildFlowExport(kind, current, (svg) =>
        svgToPng(svg, { background: current.dark ? "#0b1220" : "#ffffff" }),
      );
      if (!result.ok) return onNote(result.message);
      download(result.blob, result.fileName);
    } catch (error) {
      onNote(error instanceof Error ? `Falha ao exportar: ${error.message}` : "Falha ao exportar.");
    }
  }

  return (
    <span className="diagram-menu-wrap">
      <button
        type="button"
        className="diagram-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      >
        <i className="fa-solid fa-file-export" aria-hidden="true" /> Exportar{" "}
        <i className="fa-solid fa-caret-down" aria-hidden="true" />
      </button>
      {open && (
        <div className="diagram-menu" role="menu" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
          {ITEMS.map((item) => (
            <button key={item.kind} type="button" role="menuitem" onClick={() => void run(item.kind)}>
              <i className={`fa-solid ${item.icon}`} aria-hidden="true" /> {item.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
