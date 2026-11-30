import type { ImportProblem } from "../../features/video/import-model.ts";

/** Error message of the import card: what happened, the allowed folders and how to fix it. */
export function ImportNotice({ problem }: { problem: ImportProblem }) {
  return (
    <div className="vp-msg bad">
      <b>
        <i className="fa-solid fa-circle-xmark vp-bad" aria-hidden="true" /> {problem.title}
      </b>
      {problem.roots && problem.roots.length > 0 && (
        <>
          <span className="vp-mute">Pastas permitidas:</span>
          <pre>{problem.roots.join("\n")}</pre>
        </>
      )}
      {problem.hint && <span className="vp-mute">{problem.hint}</span>}
      {problem.setup && <pre>HARNESS_VIDEO_IMPORT_ROOTS=D:\Lives;E:\Gravacoes</pre>}
    </div>
  );
}
