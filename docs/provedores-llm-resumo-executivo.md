# Provedores de LLM no Harness: resumo executivo

Data da fotografia: 30/11/2026. Fontes: código e documentação do repositório, configuração local do 9Router (versão 0.5.112) e seu histórico de uso. Nenhuma chamada a modelo foi feita para produzir este documento, e ele não contém chaves nem credenciais.

## 1. O que é o produto

Harness é um espaço de trabalho aberto e auto-hospedado que replica os Projetos do Claude Chat para vários motores de IA. Cada projeto guarda instruções, memória, arquivos de contexto, conversas e skills em uma pasta única; adaptadores projetam essa pasta em cada motor e importadores trazem as conversas de volta. Backend em Node, interface web local. Cada usuário usa as próprias assinaturas e chaves.

## 2. Resumo

- Existem **cinco motores de chat**: Claude Code, Codex, Gemini/Antigravity, OpenCode e Ollama local.
- A maior parte do acesso é feita por **CLIs e serviços locais**, aproveitando o login de assinatura de cada ferramenta. A chamada HTTP direta a um provedor de nuvem encontrada no código do servidor e das ferramentas é a do **Google AI Studio** (Gemini). Não há adaptador direto para a API da Anthropic nem da OpenAI.
- O **9Router** (gateway local, porta 20128) reúne vários provedores em "combos" com queda em cascata. Os combos são acessados **através do OpenCode**; o Harness em si só inicia o serviço e lê o histórico de uso.
- Há uma camada de **roteamento** (script, depois modelo local, depois nuvem), verificação de qualidade com uma repetição gratuita e telemetria de consumo.
- Principais problemas hoje: várias conexões do 9Router com erro de saldo, cota ou autenticação; combos que apontam para provedores sem conexão registrada; e listas de modelos espalhadas em vários arquivos.

## 3. Arquitetura de acesso

```
Interface web e CLIs do Harness
 |-- Claude Code CLI ............ assinatura Claude (ou ANTHROPIC_API_KEY)
 |-- Codex CLI .................. login ChatGPT
 |-- Gemini
 |     |-- Antigravity CLI (agy)  assinatura Google (prioridade)
 |     |-- Google AI Studio ..... GEMINI_API_KEY ou GOOGLE_API_KEY (reserva)
 |-- Ollama ..................... daemon local, porta 11434
 |-- OpenCode (servidor local, porta 63186)
       |-- modelos próprios, inclusive gratuitos (sufixo -free)
       |-- 9Router (porta 20128) -> combos -> provedores
```

## 4. Motores

| Motor | Como conecta | Autenticação | Modelo padrão no catálogo | Outros modelos listados |
|---|---|---|---|---|
| Claude Code | CLI com streaming, na pasta do projeto, com MCPs do projeto | Plano Pro/Max ou chave | `sonnet` (Sonnet 5.5) | Opus 5.5, Fable 5.1, Haiku 5.5, Haiku 4.5, Sonnet 5 |
| Codex | `codex exec` em JSONL, retoma sessão nativa | Login ChatGPT | `gpt-5.6-terra` | `gpt-5.6-luna`, `gpt-5.6-sol` |
| Gemini / Antigravity | `agy`; sem ele, API do AI Studio com streaming | Assinatura Google ou chave | `gemini-3.8-flash` (em erro 503 cai para 3.7 Flash na API) | Gemini 4 Argon, 3.7 Flash, 3.1 Pro, Claude 5.5 e GPT-OSS 120B via Antigravity |
| OpenCode | API HTTP v2 do servidor local, protegida por senha | Login por provedor no próprio OpenCode | `glm-5.3-flash-free` | Qwen, MiMo, DeepSeek, Kimi, Grok Code, Nemotron e combos do 9Router |
| Ollama | `/api/generate` local, exige cerca de 3000 MB de RAM livre | Nenhuma | `qwen2.5-coder:1.5b` | Lista real vem dos modelos instalados |

Os nomes de modelo acima são os cadastrados em `tools/lib/engines/catalog.json`; a disponibilidade real depende de cada conta.

Estado desta máquina: CLIs `claude`, `codex`, `opencode`, `ollama` e `9router` instaladas; `agy` ausente; serviços 9Router, OpenCode e Ollama respondendo; único modelo local instalado é `qwen3.5:4b`.

## 5. Onde cada motor é usado

| Uso | Claude | Codex | Gemini | OpenCode | Ollama |
|---|---|---|---|---|---|
| Chat da interface | sim | sim | sim | sim | sim |
| Ateliê (agente de protótipos) | sim, somente leitura | sim, somente leitura | sim (API direta com chamada de funções, ou CLI) | sim (adaptador HTTP) | sim |
| Sugestão de recortes de vídeo | sim (Haiku, Sonnet) | em breve | em breve | em breve | sim |
| Extração e consolidação de memória | sim | não | não | sim (só gratuitos, salvo autorização) | sim |
| Delegação por linha de comando | não | não | não | sim (gratuitos; combos com autorização explícita) | não |
| Importação de conversas | sim | sim | sim | sim | não |

Contexto do projeto chega a cada motor assim: Claude Code por hook; Codex e OpenCode por bloco gerenciado em `AGENTS.md`; Gemini por Knowledge Item.

## 6. 9Router

### 6.1 Combos configurados (15)

Ordem de tentativa, da esquerda para a direita. Prefixos: `oc` OpenCode, `ag` Antigravity, `cc` Claude, `cx` Codex, `cf` Cloudflare AI, `kr` Kiro, `ollama` Ollama na nuvem (diferente do Ollama local).

| Combo | Cadeia |
|---|---|
| harness-planejamento | openrouter/nemotron-3.5-super-vl, oc/deepseek-v4.1-flash-free, ag/claude-opus-5-5, cc/claude-opus-5-5 |
| harness-implementacao (padrão do OpenCode) | oc/deepseek-v4.1-flash-free, nvidia/minimax-m3.1-flash, oc/glm-5.3-flash-free, kr/MiniMax-M2.5, ag/claude-sonnet-5-5, cc/claude-sonnet-5-5 |
| harness-bugs | oc/glm, openrouter/nemotron, cf/deepseek-r1-distill, cx/gpt-6-astra, ag/claude-sonnet-5-5 |
| harness-testes | oc/glm, oc/deepseek, cf/gpt-oss-20b, kr/MiniMax-M2.5, ag/claude-sonnet-5-5, cc/claude-sonnet-5-5 |
| harness-review | openrouter/nemotron, cf/deepseek-r1-distill, ollama/gpt-oss:120b, oc/glm, cc/claude-opus-5-5, cx/gpt-6-astra |
| harness-refatoracao | nvidia/minimax, oc/nemotron-super-vl-free, oc/deepseek, oc/glm, cx/gpt-6-astra, cc/claude-sonnet-5-5 |
| harness-pesquisa | openrouter/nemotron, oc/glm, ollama/gpt-oss:120b, ag/gemini-4-argon, cc/claude-opus-5-5 |
| harness-documentacao | ollama/gpt-oss:120b, oc/glm, oc/nemotron-lightning-free, cf/gpt-oss-20b, ag/gemini-3.8-flash, cc/claude-sonnet-5-5 |
| harness-diagramas | openrouter/nemotron, oc/glm, glm/glm-5.1, cc/claude-haiku-5-5, ag/claude-sonnet-5-5, cc/claude-sonnet-5-5 |
| harness-design | oc/glm, oc/deepseek, nvidia/minimax, ag/gemini-4-argon, ag/claude-sonnet-5-5, cc/claude-sonnet-5-5 |
| harness-loop (somente gratuitos) | oc/glm, nvidia/minimax, oc/nemotron-lightning-free, cf/gpt-oss-20b |
| harness-orquestracao | openrouter/nemotron, oc/glm, openrouter/nemotron-3-ultra:free, ollama/gpt-oss:120b, cc/claude-opus-5-5, cx/gpt-6-astra |
| harness-review-fusion (experimento, modo fusão) | openrouter/nemotron, cf/deepseek-r1-distill, ollama/gpt-oss:120b; juiz oc/glm |
| harness-bugs-smart (experimento, roteador "smart") | oc/glm, openrouter/nemotron, cf/deepseek-r1-distill, oc/deepseek |
| claudflare-codigo | três modelos da Cloudflare AI |

### 6.2 Conexões registradas (12)

Situação é o último teste ou erro guardado pelo 9Router, não um teste feito agora.

| Conexão | Situação | Último erro |
|---|---|---|
| nvidia, gemini-cli, cloudflare-ai, kiro | ativa | nenhum |
| openrouter | indisponível | 402, créditos insuficientes (25/11) |
| claude | indisponível | 429, limite da conta (25/11) |
| ollama (nuvem) | indisponível | 402, sem créditos (17/11) |
| deepseek | indisponível | 402, sem saldo (30/10) |
| glm | indisponível | 429, sem saldo (30/10) |
| mistral | indisponível | 429, limite de taxa (30/10) |
| gemini (chave) | indisponível | 502, tempo esgotado (30/10) |
| endpoint compatível com OpenAI | indisponível | 401, token inválido (30/10) |

Não há conexão registrada para **Antigravity** nem para **Codex**, embora os combos usem `ag/` e `cx/`. Os modelos `oc/` (OpenCode gratuito) não aparecem nessa lista.

### 6.3 Uso registrado pelo 9Router (31/10 a 25/11)

Só chamadas com sucesso que passaram pelo 9Router; o uso direto das CLIs Claude e Codex não entra. Tokens de entrada incluem leitura de cache.

| Provedor | Chamadas | Participação | Entrada (milhões) | Saída (mil) | Última chamada |
|---|---|---|---|---|---|
| OpenCode | 1279 | 61% | 65,8 | 845 | 25/11 |
| NVIDIA | 268 | 13% | 11,6 | 176 | 06/11 |
| Kiro | 199 | 9% | 6,5 | 99 | 06/11 |
| Antigravity | 138 | 7% | 1,5 | 55 | 17/11 |
| Cloudflare AI | 72 | 3% | 0,4 | 30 | 06/11 |
| Ollama (nuvem) | 70 | 3% | 1,6 | 26 | 03/11 |
| OpenRouter | 52 | 2% | 1,5 | 176 | 09/11 |
| Claude | 24 | 1% | 2,0 | 10 | 25/11 |

## 7. Roteamento, qualidade e custo

**Roteador em camadas** (ligado por padrão; `HIA_ROUTING_ENABLED=false` desliga):

1. Script: pedidos curtos e determinísticos (por exemplo, status do git) são resolvidos sem LLM.
2. Local: tarefas leves de formato estrito, em conversa nova, podem ir para o Ollama `qwen3.5:4b`; se ele falhar sem emitir texto, segue para a nuvem.
3. Nuvem: o motor escolhido pelo usuário é mantido; o sistema registra um combo sugerido.

**Aplicação automática de combo** (`HIA_COMBO_ROUTING=true`, ligada nesta máquina): vale só para o motor OpenCode e só quando o modelo escolhido é o padrão `9router/harness-implementacao`. A conversa permanece no combo.

**Matriz de tarefas** (`tools/lib/routing/routing-matrix.json`): T0 script sem LLM; T1 barato (Haiku 5.5 ou gratuitos); T2 intermediário (Sonnet 5.5); T3 robusto (Opus 5.5). Cada tipo de tarefa indica o combo executor e a alternativa.

**Qualidade**: respostas vazias, truncadas ou com chamada de ferramenta falsa são marcadas; vazias e falsas são repetidas uma única vez com modelo gratuito. Modelo pago nunca é usado automaticamente nessa repetição.

**Custo**: extração e delegação recusam modelos pagos por padrão. A página `/consumo` mostra cotas, uso por projeto e tabelas de 9Router, OpenCode e Gemini.

## 8. Credenciais e distribuição

- Logins de assinatura ficam com cada CLI, no perfil do usuário.
- Chaves usadas pelo Harness ficam em `global/.env`, fora do Git; chaves de provedores do 9Router ficam no próprio 9Router.
- A decisão ADR-020 (**status: proposta**) define distribuição aberta, auto-hospedada, com chaves do próprio usuário configuradas no 9Router, Docker primeiro e app desktop só com demanda.
- As histórias 25.08 (Docker e primeira execução guiada, que pediria as chaves) e 25.09 (abertura do repositório) estão **planejadas**.

## 9. Lacunas e riscos

1. **Cascatas degradadas.** Cinco combos começam pelo OpenRouter (planejamento, pesquisa, review, orquestração, diagramas) e um pelo Ollama na nuvem (documentação), ambos com erro 402 registrado. A queda para o próximo item cobre erros e respostas vazias, mas acrescenta tentativa inútil.
2. **Entradas `ag/` e `cx/` sem conexão registrada.** Pela configuração, tendem a falhar; falta confirmar com um teste.
3. **Cauda premium frágil.** A conexão Claude do 9Router está com erro de limite.
4. **Falhas silenciosas.** Travamento, texto cortado ou resposta errada chegam como sucesso; o controle precisa estar no Harness.
5. **Sem registro de combo por chamada.** O 9Router não guarda qual combo atendeu nem as falhas; o Harness só mede o que ele mesmo roteou.
6. **Listas de modelos espalhadas** entre o catálogo de motores, o registro de modelos do roteador, a matriz de tarefas, a configuração do OpenCode e do 9Router e uma lista fixa na sugestão de recortes. Não há um cadastro único de provedores nem tela para administrá-los.
7. **Gemini sem `agy` (leitura do código, sem teste).** Os modelos Claude e GPT-OSS listados no motor Gemini seriam enviados à API do Google, que não os atende. O status do motor também se declara disponível sempre.
8. **Documentação desatualizada.** O guia de credenciais diz que o Codex fica fora do `npm run sync` (o script já inclui o Codex) e que o Gemini sem chave grava em um arquivo de ponte (o motor hoje devolve erro). As instruções do projeto citam quatro motores; o código tem cinco.
9. **Modelo local padrão ausente.** O catálogo aponta `qwen2.5-coder:1.5b`, que não está instalado; a lista dinâmica contorna no chat.
10. **Cota gratuita limitada.** O OpenCode gratuito já bloqueou medições com HTTP 429.

Pendência aberta: aprovar a nova ordem do combo de diagramas (Claude Haiku 5.5 antes do Sonnet 5.5 na parte paga). Nada foi alterado.

## 10. Restrições para qualquer proposta

- Mudança de comportamento de motor deve funcionar em todos os motores ou declarar qual fica de fora e por quê.
- Cada usuário usa as próprias chaves; sem SaaS, cobrança ou gateway de chaves compartilhadas.
- Gratuito primeiro; premium só como reserva e nunca em repetição automática.
- Chaves nunca entram no Git, em logs ou em prompts.
- Backend Node; interface migrando aos poucos para React 19, TypeScript e Vite.
- Arquivos de código pequenos e modulares (250 a 300 linhas); ícones FontAwesome, sem emojis.
