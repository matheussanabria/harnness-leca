// "Jogo" field of the suggest dialog (EP-35.06): none by default; a game adds its catalog and rules to the request.
import type { GameInfo } from "../../features/video/suggest-model.ts";

interface Props {
  games: GameInfo[] | null;
  failed: boolean;
  value: string;
  onChange: (id: string) => void;
}

export function GameField({ games, failed, value, onChange }: Props) {
  const chosen = games?.find((g) => g.id === value);
  return (
    <div className="vc-game">
      <label htmlFor="vc-sg-game">Jogo</label>
      <select
        id="vc-sg-game"
        value={chosen ? value : ""}
        disabled={!games?.length}
        aria-describedby="vc-sg-game-note"
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Nenhum</option>
        {games?.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
      <div id="vc-sg-game-note" className="vc-mute vc-small" role="status">
        {failed ? (
          <>
            <i className="fa-solid fa-triangle-exclamation vp-warn" aria-hidden="true" /> Não foi possível ler os jogos.
            A sugestão segue sem jogo.
          </>
        ) : chosen ? (
          <>
            <i className="fa-solid fa-circle-info" aria-hidden="true" /> O pedido de cada trecho de 10 minutos fica
            cerca de 7 KB maior e usa mais do motor. Cada sugestão passa a trazer categoria, prioridade (P0 a P3) e nota
            calculada pelo sistema. O impacto visual é limitado, porque a IA só lê a transcrição; essas sugestões pedem
            validação visual.
          </>
        ) : (
          "Com um jogo escolhido, a IA usa o catálogo de momentos e as regras daquele jogo."
        )}
      </div>
    </div>
  );
}
