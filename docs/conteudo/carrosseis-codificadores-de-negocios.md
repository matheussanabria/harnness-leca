# Carrosséis Instagram - Codificadores de Negócios

Status: rascunho de conteúdo (textos e direção visual), revisado em 2026-11-24.
Regra visual: sem emojis; ícones só FontAwesome (`fa-solid` / `fa-regular`).
Os carrosséis já criados no CarrosseIA (versão anterior) não foram alterados; este documento guarda a versão revisada.

---

## Carrossel 1 - Apresentação: Matheus e a Codificadores de Negócios (7 slides)

Voz: primeira pessoa (Matheus é a cara da marca). Só entram os serviços prestados hoje: sistemas sob medida e landing pages. Não comunicar frentes futuras ao cliente.

| # | Título (grande) | Texto de apoio | Ícone | Direção visual |
|---|---|---|---|---|
| 1 | Codificadores de Negócios: código que resolve problema de negócio | Deslize e conheça quem está por trás e como eu trabalho. | fa-code | Capa limpa, nome da marca, seta de deslizar |
| 2 | Eu sou o Matheus e programo há 4 anos | Trabalho com Java, Spring Boot e React. Programo para o seu negócio dar certo, não para o código ficar bonito. Cada tela e cada regra que eu entrego nasce de uma necessidade real do cliente. | fa-user | Foto ou avatar + 3 tags da stack |
| 3 | O problema é tecnologia sem foco no resultado do negócio | Site que não converte. Sistema que ninguém usa. Planilha que virou gargalo. Em 4 anos eu vi o mesmo padrão: o código existe, mas o negócio não ganha nada com ele. | fa-triangle-exclamation | Lista com marcadores riscados |
| 4 | Hoje eu atuo em 2 frentes para o negócio crescer | 1. Criação de sistemas sob medida, no formato que o seu processo precisa. 2. Landing pages feitas para converter visita em contato. Cada frente nasce de um objetivo claro, com resultado que dá para medir. | fa-layer-group | Dois blocos lado a lado, um ícone por frente (fa-gears e fa-window-maximize) |
| 5 | Trabalho em 4 passos simples e mensuráveis | 1. Entender o negócio. 2. Entregar em partes pequenas. 3. Medir o resultado. 4. Evoluir com base nos dados. Você vê valor a cada entrega, sem esperar meses por um sistema fechado. | fa-list-check | Linha do tempo horizontal |
| 6 | Na prática, entreguei um sistema de estoque de veículos | Login com Google validado na API, fotos otimizadas direto no navegador e publicação em servidor próprio. Um sistema real, em uso, construído em partes pequenas e evoluído a cada entrega. | fa-car | Print da tela (sem dados reais) |
| 7 | Vamos conversar sobre o seu negócio? | Siga a Codificadores de Negócios e acompanhe o conteúdo. Salve este post para lembrar depois. | fa-paper-plane | CTA grande, contraste alto |

Legenda sugerida: "Nasceu a Codificadores de Negócios. Eu sou o Matheus e vou mostrar, na prática, como transformar necessidade de negócio em software. Salve este post e acompanhe."

Removido nesta revisão: o slide "Curto e longo prazo" (revelava frentes futuras) e as frentes "Marketing e conteúdo" e "Automação com IA" da lista de serviços.

---

## Carrossel 2 - LLM no trabalho: para quem programa e para quem não programa (10 slides)

Público: outros devs e pessoas que usam IA em tarefas gerais, porque o tema afeta a todos. Linguagem clara, para leigos e semi leigos: sem jargão (BDD, MCP, harness, token, diff, PR). Cada etapa traz o caso real do nosso projeto e o equivalente para o dia a dia.

| # | Título | Texto | Ícone |
|---|---|---|---|
| 1 | Você usa IA no trabalho? Veja o que ela faz bem e onde erra | Para quem programa e para quem usa no dia a dia. Sem jargão, com exemplos reais. | fa-robot |
| 2 | A IA não conhece você: ela só lê o que você escreve | Uma LLM é como um assistente que completa textos com base no que recebeu. Ela não conhece a sua empresa nem o seu projeto. Quanto mais clara a sua explicação, melhor a resposta, seja para código, e-mail ou relatório. | fa-brain |
| 3 | Dar contexto separa uma boa resposta de uma genérica | No nosso projeto, entregamos a cada pergunta as regras e o histórico, para a IA não começar do zero. No seu dia a dia, abra o pedido com 3 coisas: quem você é, o objetivo e o formato que espera. | fa-database |
| 4 | Primeiro, ela transforma ideia solta em pedido claro | Ela organiza a ideia em tarefas com um "pronto quando", por exemplo: "o cliente entra com a conta Google". No trabalho comum, cole as anotações de uma reunião e peça uma lista de tarefas com responsável e prazo. | fa-clipboard-list |
| 5 | Depois, ela ajuda no visual, se você der um padrão | Sem regra, a IA inventa um estilo novo a cada tela. Montamos uma biblioteca com 50 peças visuais e um jeito de entregar só a peça pedida. Fora do código, mande logo, cores e um exemplo antes de pedir um slide. | fa-palette |
| 6 | Na hora de decidir, ela compara e você escolhe | Pedimos prós e contras e registramos o motivo. Assim optamos por uma ferramenta de publicação mais simples e separamos 5 ambientes de teste. Serve também para comparar fornecedor, ferramenta ou orçamento. | fa-sitemap |
| 7 | Na execução, ela faz o trabalho pesado, mas o rumo é seu | Ela escreveu o login com Google e a conversão das fotos para um formato mais leve. A segunda decisão veio de uma limitação do servidor que só nós conhecíamos. A IA executa, quem conhece a situação decide. | fa-code |
| 8 | Antes de publicar, ela confere o trabalho e você confere ela | Criamos testes a partir do que o cliente pediu, e a IA revisa as mudanças e as separa em pacotes pequenos. Publicar é sempre um passo manual, com plano de volta. Peça também para ela revisar o seu texto antes de enviar. | fa-vial |
| 9 | A IA erra com confiança, então confira sempre | Ela pode inventar um dado que soa certo. Nossas regras: nunca pular a verificação e nada que apague dados sem a confirmação de uma pessoa. Confira números, nomes e fontes antes de usar qualquer resposta. | fa-shield-halved |
| 10 | A IA acelera o trabalho, mas quem decide é você | Quer usar IA com segurança na sua empresa ou projeto? Fale com a Codificadores de Negócios e siga para mais dicas. | fa-paper-plane |

Legenda sugerida: "A IA não substitui quem trabalha. Ela acelera cada etapa quando você dá contexto e confere o resultado. Veja como usamos de verdade, em projeto de software e no dia a dia."

---

## Decisões já tomadas (2026-11-24)
- Matheus tem 4 anos na área; ele se apresenta em primeira pessoa no slide 2 do carrossel 1.
- Perfil do Instagram: `codificadoresdenegocios` (alternativa: `matheus.dv`). O CTA do último slide segue "Siga a Codificadores de Negócios e acompanhe"; trocar se surgir palavra-chave.
- O projeto de veículos (57multimarcas) pode ser citado como caso.
- Serviços comunicados ao cliente hoje: sistemas sob medida e landing pages. Frentes futuras não são divulgadas.
- Carrossel 2 voltado a devs e ao público geral, em linguagem para leigos e semi leigos.
- Sem capa por IA (só tipografia); templates usados: `brand` (carrossel 1) e `ia` (carrossel 2).
- Identidade visual nova, independente do design system 57Multimarcas.
- Limite da ferramenta CarrosseIA: máximo de 10 slides por carrossel e sem travessão nos textos.

## Paleta (a ajustar)

Proposta original (psicologia das cores):

| Papel | Cor | Hex | Por quê |
|---|---|---|---|
| Fundo escuro / principal | Azul-marinho profundo | #0B1F3A | Confiança, estabilidade e seriedade |
| Destaque de tecnologia | Turquesa | #14B8A6 | Inovação, clareza e equilíbrio |
| Ação / CTA | Âmbar | #F5A623 | Energia e urgência positiva |
| Fundo claro | Off-white | #F4F6F8 | Respiro e legibilidade |
| Texto | Grafite | #1F2A37 | Contraste alto sem a dureza do preto |

Preferência nova do Matheus: tons de laranja, roxo e preto. Falta definir os hex dessa variação e salvar como modelo no app (Meu modelo, "usar sempre").

Regras: no máximo 3 cores por slide; laranja/âmbar só em ação ou destaque único; contraste mínimo 4.5:1 no texto. Fonte sugerida: Inter (texto) e JetBrains Mono (detalhes de código).

## Pendências
- Definir a paleta final (laranja, roxo e preto) e salvar como modelo no CarrosseIA.
- Decidir se a "Automação com IA" volta à lista de serviços (hoje está fora).
- Recriar os dois carrosséis no CarrosseIA com esta versão, quando você autorizar (custa 2 créditos).
- Aplicar os ícones FontAwesome no editor (a ferramenta não permite escolher ícones).
