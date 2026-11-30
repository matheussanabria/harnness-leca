// Pure rules of the "Importar do disco" card (EP-28.08 part 2): sizes, names and error messages.
const GB = 1024 ** 3;

/** "6,8" for 6.8 GB in bytes (pt-BR decimal comma). */
export function formatGb(bytes: number): string {
  return (bytes / GB).toFixed(1).replace(".", ",");
}

/** "3,2 de 6,8 GB (47%)" when the size is known, "47%" otherwise. */
export function copyProgressText(percent: number, sizeBytes: number | null | undefined): string {
  if (!sizeBytes || sizeBytes <= 0) return `${percent}%`;
  return `${formatGb((sizeBytes * percent) / 100)} de ${formatGb(sizeBytes)} GB (${percent}%)`;
}

/** Size of the import from the saved origin or the job result; null when neither has it. */
export function importSize(origin: { sizeBytes: number } | null | undefined, result: unknown): number | null {
  if (origin && origin.sizeBytes > 0) return origin.sizeBytes;
  const fromJob = (result as { sizeBytes?: unknown } | null | undefined)?.sizeBytes;
  return typeof fromJob === "number" && fromJob > 0 ? fromJob : null;
}

/** "9f2c41ab…e07d63" for a long sha256; short ones are kept as they are. */
export function shortSha(sha: string): string {
  return sha.length > 16 ? `${sha.slice(0, 8)}…${sha.slice(-6)}` : sha;
}

/** Name used in bruto/: the typed one, or the last part of the path. */
export function importName(path: string, name: string): string {
  const typed = name.trim();
  if (typed) return typed;
  return path.trim().split(/[\\/]/).pop() ?? "";
}

export interface ImportProblem {
  title: string;
  hint?: string;
  /** Allowed folders, when the server listed them. */
  roots?: string[];
  /** Show the HARNESS_VIDEO_IMPORT_ROOTS example. */
  setup?: boolean;
  /** Which input to mark as invalid. */
  field: "path" | "name" | null;
}

/** Maps an API error code to the message of the approved prototype. */
export function importProblem(code: string, message: string, roots?: string[]): ImportProblem {
  switch (code) {
    case "import_disabled":
      return {
        title: "A importação está desligada",
        hint: "Defina as pastas permitidas no arquivo .env e reinicie o painel. Separe várias pastas com ponto e vírgula.",
        setup: true,
        field: null,
      };
    case "outside_roots":
      return {
        title: "Esta pasta não está liberada para importação",
        hint: "Mova o arquivo para uma das pastas permitidas ou inclua a pasta em HARNESS_VIDEO_IMPORT_ROOTS.",
        roots: roots ?? [],
        field: "path",
      };
    case "file_exists":
      return {
        title: "Já existe um arquivo com este nome em bruto/. Escolha outro nome.",
        hint: "O arquivo existente não foi alterado. Preencha o campo “Nome em bruto/”.",
        field: "name",
      };
    case "not_a_file":
      return { title: "Não encontramos um arquivo neste caminho.", hint: "Confira o caminho completo.", field: "path" };
    case "not_a_video":
      return { title: "Este arquivo não parece ser um vídeo.", hint: "Use MP4, MOV, MKV ou WebM.", field: "path" };
    case "invalid_name":
      return {
        title: "Este nome não pode ser usado em bruto/.",
        hint: "Use letras, números, ponto, hífen e sublinhado, com a extensão do vídeo.",
        field: "name",
      };
    case "video_busy":
      return {
        title: "Já há um trabalho em andamento neste vídeo.",
        hint: "Espere terminar ou cancele antes de importar.",
        field: null,
      };
    default:
      return { title: message || "Não foi possível importar o arquivo.", field: null };
  }
}
