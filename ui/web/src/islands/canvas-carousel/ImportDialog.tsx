// Import dialog: paste a JSON roteiro (the format the agents write) or plain text with `---` between slides.
import { useEffect, useRef, useState } from "react";
import { parseImport } from "../../features/carousel/normalize.ts";
import type { CarouselData } from "../../features/carousel/types.ts";

interface Props {
  open: boolean;
  onClose: () => void;
  onImport: (data: CarouselData) => void;
}

export function ImportDialog({ open, onClose, onImport }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setText("");
      setError("");
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const confirm = () => {
    if (!text.trim()) return setError("Cole um roteiro ou escolha um arquivo.");
    try {
      onImport(parseImport(text));
      onClose();
    } catch (e) {
      setError(`Não consegui ler o roteiro: ${(e as Error).message}`);
    }
  };

  return (
    <dialog ref={ref} className="carousel-dialog" aria-labelledby="carouselImportTitle" onClose={onClose}>
      <h3 id="carouselImportTitle">Importar roteiro</h3>
      <p>
        Cole o JSON gerado pelo agente <b>ou</b> texto simples: um slide por bloco, separados por uma linha com{" "}
        <code>---</code>. A primeira linha do bloco vira o título e o resto vira o texto. Use <code>*palavra*</code>{" "}
        para destacar.
      </p>
      <textarea
        rows={14}
        value={text}
        aria-label="Roteiro"
        placeholder={"Título da capa com *destaque*\nSubtítulo da capa\n---\nSegundo slide\nTexto do segundo slide"}
        onChange={(e) => setText(e.target.value)}
      />
      <p>
        <label>
          Ou um arquivo:{" "}
          <input
            type="file"
            accept=".json,.txt,.md"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
            }}
          />
        </label>
      </p>
      {error ? (
        <p className="carousel-dialog__error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="carousel-dialog__hint">Importar troca o carrossel inteiro; o desfazer volta ao anterior.</p>
      <menu>
        <button type="button" className="carousel-btn" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="carousel-btn carousel-btn--primary" onClick={confirm}>
          Montar carrossel
        </button>
      </menu>
    </dialog>
  );
}
