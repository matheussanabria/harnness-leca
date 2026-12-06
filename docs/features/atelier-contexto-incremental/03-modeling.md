# Modelagem: contexto incremental

## Fluxo
1. O controller abre `openContextSession` com motor, sessao, prototipo e instrucao.
2. Com registro valido da sessao, `context()` devolve a diferenca; sem registro, o contexto completo.
3. Resposta concluida: `commit()` grava os hashes do que esta no disco. Falha ou cancelamento: `forget()`.
4. OpenCode com sessao apagada (404/410): `restart()` devolve o completo antes do envio.

## Decisoes
- Estado em memoria, sem arquivo: o erro possivel e reenviar demais, nunca de menos.
- Motores que retomam: claude, codex, opencode. Gemini e Ollama recebem sempre o completo.
- CSS que so cresceu: vai o trecho novo; reescrito: vai o arquivo (ate 60 mil caracteres).
- Completo de novo apos 10 mensagens incrementais ou quando a instrucao das ferramentas muda.
- Sem mudanca de API nem de evento SSE.
