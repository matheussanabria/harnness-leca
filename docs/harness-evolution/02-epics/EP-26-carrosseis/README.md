---
id: EP-26
titulo: Criador de carrosséis no Canvas
prioridade: P1
status: em-andamento
depende: [EP-19, EP-21, EP-25]
tags: [harness-evolution, epico, canvas, carrossel, instagram, conteudo]
---

# EP-26: Criador de carrosséis no Canvas

[Voltar ao índice](../../00-index.md)

## Objetivo

Trazer para dentro do Harness o Carrossel MVP (editor estático de carrosséis para Instagram: tema, roteiro, slides, PNG), com os carrosséis salvos por projeto e o roteiro escrito pelo chat dos agentes.

## Problema em uma frase

O MVP vive numa pasta solta, guarda o carrossel só no navegador e depende de colar o JSON que o agente escreveu em outra conversa.

## Decisões

- O carrossel é um kind do Canvas (`carousel`, `data.schema = "carousel@1"`), como `diagram` e `mindmap` (ADR-014): ganha store por projeto, `rev`, lixeira, assets e o workspace de três colunas.
- O formato do roteiro é o mesmo do MVP (`schema/carrossel.schema.json`), então os roteiros já prontos abrem sem conversão.
- O MVP aprovado vale como protótipo (decisão do usuário em 2026-11-24). Gabarito visual: os PNGs exportados pelo MVP para os dois carrosséis da Codificadores de Negócios.
- Exportação no navegador com `html-to-image` 1.11.11 (MIT, mesmo arquivo do MVP, carregado sob demanda) e fontes locais, para o PNG sair com a fonte certa.

## Histórias

| Id | História | Status |
|---|---|---|
| [26.01](26.01-editor-carrossel-canvas.md) | Editor de carrosséis como kind do Canvas, com chat e exportação | implementada, aguardando aceite |
| [26.02](26.02-perfil-negocio-kit-marca.md) | Perfil do negócio e kit de marca: o JSON de perfil do guia de vendas vira contexto do projeto; cores, fontes e tom de voz entram no editor (modelo "marca") e no chat | implementada, aguardando aceite |
| [26.03](26.03-biblioteca-estruturas-briefing.md) | Biblioteca de estruturas e briefing: estruturas narrativas com papel por slide, ganchos, CTAs por etapa do funil; painel de briefing monta um prompt curto só com as peças escolhidas | implementada, aguardando aceite |
| [26.04](26.04-skills-e-papeis-conteudo.md) | Skills e papéis: `carousel-copy` (funil, ângulo, gancho, gatilhos com limites éticos) e `carousel-design` (paleta, contraste, tipografia, grid, ritmo) no DAI; agente `content-strategist` e uma linha no `ux-ui-designer` | implementada, aguardando aceite |
| [26.05](26.05-revisor-automatico.md) | Revisor automático: avisos no slide para texto longo, mais de uma ideia, CTA ausente ou duplo, gancho fraco, número sem fonte, urgência falsa, contraste e fonte pequena; botão "Revisar com o perfil" | aceita |
| [26.06](26.06-variacoes-de-gancho.md) | Variações de gancho: 3 a 5 capas por ângulo para escolher, as outras ficam guardadas para teste | implementada, aguardando aceite |
| [26.07](26.07-workflow-content-delivery.md) | Workflow `content-delivery` no DAI: briefing, roteiro, direção visual, montagem, revisão e exportação, com gates | implementada, aguardando aceite |
| [26.08](26.08-resultados-por-carrossel.md) | Resultado por carrossel: alcance, salvamentos, compartilhamentos, comentários e conversas registrados à mão, comparados por ângulo e estrutura | implementada, aguardando aceite |
| [26.09](26.09-aba-ativa-tema-claro.md) | Correção: aba ativa do Design some no tema claro (rota curta) | implementada |
| [26.10](26.10-elementos-do-slide.md) | Elementos do slide configuráveis (posições do topo e do rodapé, progresso em barra, paginação, textos) e camadas por slide | implementada, aguardando aceite |
| [26.11](26.11-formatos-por-nome.md) | Formato por nome: Post, Reels, TikTok, Thumbnail e Vídeo, com a resolução de cada um | implementada, aguardando aceite |
| [26.12](26.12-novas-opcoes-de-marca.md) | Novas opções de marca: mais de um kit de marca por projeto para escolher no editor | implementada, aguardando aceite |
| [26.13](26.13-ortografia-e-sentido.md) | Ortografia e sentido: módulo de linguagem na skill, regra de um CTA no chat, checagens de linguagem no revisor e a série de 18 carrosséis corrigida | implementada, aguardando aceite |
| [26.14](26.14-inspetor-de-camadas.md) | Inspetor de camadas no estilo do Ateliê: botão Camadas, abas Camadas, Propriedades e Carrossel, cadeado, arrastar e elementos extras | implementada, aguardando aceite |
| [26.15](26.15-dock-lateral-do-editor.md) | Dock lateral fixa, redimensionável e recolhível que reúne Editar e Camadas (protótipo no Ateliê) | implementada, aguardando aceite |
| [26.16](26.16-propriedades-da-camada.md) | Propriedades de cada camada (posição, tamanho, layout, tipografia, aparência) e alças para mover e redimensionar no slide | implementada, aguardando aceite |

## Plano (2026-11-24)

Ideia central: prompt curto porque o conhecimento vira dado e regra, não texto solto.

- **Dado:** perfil do negócio (26.02) e biblioteca de estruturas, ganchos, CTAs e gatilhos (26.03). O agente escolhe dentro de opções, não inventa.
- **Briefing:** etapa do funil, nível de consciência (Schwartz), ângulo, estrutura e CTA. Cada escolha puxa só o pedaço da biblioteca que importa; o resto não vai ao prompt.
- **Skill:** o "porquê" de cada regra fica nas skills (26.04), carregadas por fase. O chat do editor manda só o resumo.
- **Código:** o que dá para medir (tamanho, contraste, CTA único, número sem fonte, palavras de urgência) é checado pelo revisor (26.05), não pedido ao modelo.
- **Aprendizado:** variações de gancho (26.06) e resultado registrado (26.08) mostram qual ângulo e estrutura funcionam para cada público.

Estruturas da biblioteca (primeira versão): PAS, AIDA, lista ("3 sinais de que..."), passo a passo, mito e verdade, erro comum, antes e depois, comparação de caminhos (papel, planilha, sistema), caso real, bastidor e objeções respondidas. Cada uma define o papel de cada slide (gancho, tensão, virada, prova, CTA) e as etapas do funil em que serve.

Fonte do conteúdo de vendas: `docs/conteudo/guia-completo.md` (funil, níveis de consciência, gatilhos por etapa e canal, ganchos de preencher, limites éticos, perfil do negócio em JSON e o prompt de revisão contra invenção). As skills levam só o método genérico; o que é de um cliente fica no perfil.

Fora deste épico: os mesmos perfil e briefing para outros canais (roteiro de Reels, mensagens de WhatsApp, landing), num épico próprio depois da 26.05.
