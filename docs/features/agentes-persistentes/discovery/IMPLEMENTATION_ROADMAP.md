# Roteiro e primeira fatia

> **Revisto em 2026-12-04:** o `runtime.yaml` deu lugar ao contrato v3 no DAI e o editor visual entrou no MVP. Vale o [ADR-026](../../../harness-evolution/03-decisions/ADR-026-dai-contracts-as-base.md) e o MVP do README do EP-33.

Data: 2026-12-03. O backlog (33.01 a 33.18, em 8 fases) fica no [README do EP-33](../../../harness-evolution/02-epics/EP-33-agentes-persistentes/README.md); aqui so a ordem e o primeiro recorte.

**Gate:** nenhuma implementacao estrutural antes da sua aprovacao deste diagnostico, dos ADRs 025 e 026 e do primeiro recorte.

## Primeira fatia vertical recomendada
**Um agente DAI existente (`frontend-engineer`) ganha memoria propria por projeto, sem mudar nada no DAI.**

1. Ler o agente pela camada DAI que ja existe.
2. Aplicar um `runtime.yaml` do Harness para esse id.
3. Gravar e recuperar memoria "agente no projeto".
4. Propor uma licao e voce aprovar ou recusar na aba Memoria.
5. Usar a licao aprovada em outro projeto.

Cobre parte de 33.01, 33.04 e 33.05. Nao precisa de editor, navegador nem autonomia nova, e entrega o que voce pediu primeiro.

### Criterios de aceite
1. O agente DAI aparece com identidade e skills lidas do manifest, sem copia.
2. Uma memoria do agente em um projeto nao aparece em outro.
3. Uma licao so aparece em outro projeto depois de aprovada.
4. Recusada, a licao nao aparece em nenhum outro projeto.
5. Texto com segredo e recusado.
6. `validate_all.py` do DAI da o mesmo resultado de antes.

### Testes
Unitarios para resolucao e escopos; integracao para gravar e recuperar; um teste de isolamento entre dois projetos.

## Ordem
Fase 1 (definicao) e 2 (memoria), depois 3 (execucao), 4 (permissoes), 5 (navegador), 6 (editor), 7 (cognitiva), 8 (OpenBot).
A execucao autonoma de ferramentas so comeca com a fase 4 pronta para o motor usado.
