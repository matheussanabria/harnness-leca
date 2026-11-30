import { type FormEvent, useRef, useState } from "react";
import { VideoApiError } from "../../features/video/api.ts";
import {
  copyProgressText,
  type ImportProblem,
  importName,
  importProblem,
  importSize,
} from "../../features/video/import-model.ts";
import { ImportNotice } from "./ImportNotice.tsx";
import type { VideoModel } from "./useVideo.ts";

const EXPLAIN = [
  ["fa-lock", "O arquivo original fica onde está e não é alterado."],
  ["fa-link", "No mesmo disco vira um link: instantâneo e sem ocupar espaço extra."],
  ["fa-copy", "Em outro disco, o arquivo é copiado e pode levar alguns minutos."],
  ["fa-folder-tree", "Só vale para as pastas liberadas em HARNESS_VIDEO_IMPORT_ROOTS."],
] as const;

/** "Importar do disco": brings a big recording from this computer without uploading it (EP-28.08). */
export function ImportCard({ m }: { m: VideoModel }) {
  const [path, setPath] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<ImportProblem | null>(null);
  const [sending, setSending] = useState(false);
  const [size, setSize] = useState<number | null>(null);
  const pathInput = useRef<HTMLInputElement>(null);
  const job = m.jobKind === "import" ? m.job : null;
  const running = job?.status === "queued" || job?.status === "running";
  const busy = sending || running;
  const fileName = importName(path, name);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    if (!path.trim()) {
      setProblem({ title: "Informe o caminho completo do arquivo.", field: "path" });
      return pathInput.current?.focus();
    }
    setSending(true);
    try {
      const started = await m.api.importFile(m.videoId, path.trim(), name.trim() || undefined);
      setSize(started.sizeBytes > 0 ? started.sizeBytes : null);
      m.adoptJob("import", started.job);
    } catch (e) {
      setProblem(
        e instanceof VideoApiError
          ? importProblem(e.code, e.message, e.roots)
          : importProblem("failed", e instanceof Error ? e.message : ""),
      );
    }
    setSending(false);
  };

  const cancel = async () => {
    if (!job) return;
    try {
      await m.api.cancel(job.id);
    } catch (e) {
      m.fail(e);
    }
    pathInput.current?.focus();
  };

  const field = problem?.field;
  return (
    <section className="vp-card" aria-labelledby="vp-import-h">
      <h2 id="vp-import-h">
        <i className="fa-solid fa-hard-drive vp-accent" aria-hidden="true" /> Importar do disco
      </h2>
      <p className="vp-mute vp-flush">Para gravações grandes que já estão neste computador: nada é enviado.</p>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <label htmlFor="vp-import-path">
          Caminho completo do arquivo
          <span className="vp-hint">Exemplo: D:\Lives\live-2026-11-29.mp4</span>
        </label>
        <input
          ref={pathInput}
          id="vp-import-path"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={path}
          disabled={busy}
          aria-invalid={field === "path"}
          aria-describedby="vp-import-status"
          onChange={(e) => setPath(e.target.value)}
        />
        <label htmlFor="vp-import-name">
          Nome em bruto/ (opcional)
          <span className="vp-hint">Em branco, usa o nome do arquivo original.</span>
        </label>
        <input
          id="vp-import-name"
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="live-2026-11-29.mp4"
          value={name}
          disabled={busy}
          aria-invalid={field === "name"}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="vp-row vp-gap-top">
          <button type="submit" className="vp-primary" disabled={busy}>
            <i className="fa-solid fa-file-import" aria-hidden="true" /> Importar
          </button>
          {running && job && (
            <button type="button" onClick={() => void cancel()}>
              <i className="fa-solid fa-xmark" aria-hidden="true" /> Cancelar
            </button>
          )}
        </div>
      </form>
      <div id="vp-import-status" role="status" aria-live="polite" aria-atomic="true">
        {running && job && (
          <div className="vp-msg">
            <b>
              <i className="fa-solid fa-copy" aria-hidden="true" />{" "}
              {job.step === "hardlink" ? `Criando o link de ${fileName}` : `Copiando ${fileName}`}
            </b>
            <div
              className="vp-bar"
              role="progressbar"
              aria-valuenow={job.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Cópia"
            >
              <span style={{ width: `${job.percent}%` }} />
            </div>
            <span className="vp-mute">
              {copyProgressText(job.percent, importSize(m.state?.origin, job.result) ?? size)}. Você pode sair desta
              tela: a cópia continua.
            </span>
          </div>
        )}
        {job?.status === "cancelled" && (
          <div className="vp-msg warn">
            <b>
              <i className="fa-solid fa-ban" aria-hidden="true" /> Cópia cancelada
            </b>
            <span className="vp-mute">Nenhum arquivo parcial ficou em bruto/. O original continua intacto.</span>
          </div>
        )}
        {job?.status === "error" && <ImportNotice problem={importProblem(job.code ?? "failed", job.error ?? "")} />}
        {problem && <ImportNotice problem={problem} />}
      </div>
      <ul className="vp-explain">
        {EXPLAIN.map(([icon, text]) => (
          <li key={icon}>
            <i className={`fa-solid ${icon}`} aria-hidden="true" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
