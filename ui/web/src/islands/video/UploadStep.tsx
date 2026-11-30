import { useRef, useState } from "react";
import { uploadFile } from "../../features/video/api.ts";
import { ImportCard } from "./ImportCard.tsx";
import type { VideoModel } from "./useVideo.ts";

const MAX_GB = 2;

export function UploadStep({ m }: { m: VideoModel }) {
  const [percent, setPercent] = useState<number | null>(null);
  const abort = useRef<() => void>(() => undefined);
  const input = useRef<HTMLInputElement>(null);

  const send = async (file: File | undefined) => {
    if (!file) return;
    m.setError("");
    if (file.size > MAX_GB * 1024 ** 3) return m.setError(`O arquivo passa de ${MAX_GB} GB.`);
    const up = uploadFile(m.api.uploadUrl(m.videoId, file.name), file, setPercent);
    abort.current = up.abort;
    setPercent(0);
    try {
      await up.promise;
      await m.refreshState();
    } catch (e) {
      m.fail(e);
    }
    setPercent(null);
  };

  if (percent !== null) {
    return (
      <section className="vp-card">
        <h2>Enviando o arquivo</h2>
        <div
          className="vp-bar"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Envio"
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="vp-mute">{percent}%</p>
        <button type="button" onClick={() => abort.current()}>
          Cancelar
        </button>
      </section>
    );
  }
  return (
    <div className="vp-opts">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping is an extra; the button below does the same */}
      <section
        className="vp-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void send(e.dataTransfer.files[0]);
        }}
      >
        <i className="fa-solid fa-cloud-arrow-up" aria-hidden="true" />
        <h2>Solte a gravação aqui</h2>
        <p className="vp-mute">MP4, MOV, MKV ou WebM, até {MAX_GB} GB. O arquivo fica neste computador.</p>
        <input
          ref={input}
          type="file"
          accept=".mp4,.mov,.mkv,.webm,video/*"
          hidden
          onChange={(e) => void send(e.target.files?.[0])}
        />
        <button type="button" className="vp-primary" onClick={() => input.current?.click()}>
          Escolher arquivo
        </button>
      </section>
      <ImportCard m={m} />
    </div>
  );
}
