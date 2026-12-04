# Harness

Comece aqui: [Resumo do projeto — Português](docs/PROJECT-BRIEF.pt-BR.md) — propósito, capacidades, arquitetura, limitações e caminhos de leitura.

Start here: [Project brief — English](docs/PROJECT-BRIEF.md) — purpose, capabilities, architecture, limitations and reading paths for contributors and LLM reviewers.

Validação / Validation: [resultados e limites — results and limitations (2026-11-16)](docs/setup/VALIDATION-2026-11-16.md).

| Percurso / Reading path | Português | English |
|---|---|---|
| Arquitetura e prioridades / Architecture and priorities | [Ler](docs/architecture/PROJECT-STATUS.pt-BR.md) | [Read](docs/architecture/PROJECT-STATUS.md) |
| Visão geral / Overview | [Ler](docs/setup/01-overview.pt-BR.md) | [Read](docs/setup/01-overview.md) |
| Instalação / Installation | [Ler](docs/setup/02-installation.pt-BR.md) | [Read](docs/setup/02-installation.md) |
| Motores / Engines | [Ler](docs/setup/03-engines-and-credentials.pt-BR.md) | [Read](docs/setup/03-engines-and-credentials.md) |
| Sincronização / Sync | [Ler](docs/setup/04-first-sync.pt-BR.md) | [Read](docs/setup/04-first-sync.md) |
| Adoção / Adoption | [Ler](docs/setup/05-adopt-existing-projects.pt-BR.md) | [Read](docs/setup/05-adopt-existing-projects.md) |
| Roteiro para agentes / Agent bootstrap | [Ler](docs/agents/BOOTSTRAP.pt-BR.md) | [Read](docs/agents/BOOTSTRAP.md) |
| Adoção por agentes / Agent adoption | [Ler](docs/agents/ADOPTION.pt-BR.md) | [Read](docs/agents/ADOPTION.md) |
| Guia completo / Full setup guide | [Ler](SETUP.md) | [Read](SETUP.en.md) |
| Comandos / Commands | [Ler](docs/setup/COMANDOS.md) | [Read](docs/setup/COMANDOS.en.md) |
| Importadores / Importers | [Ler](docs/setup/importadores.md) | [Read](docs/setup/importadores.en.md) |
| Rotinas / Routines | [Ler](docs/setup/rotinas-e-sync.md) | [Read](docs/setup/rotinas-e-sync.en.md) |
| Desenvolvimento / Development | [Ler](docs/setup/interface-e-desenvolvimento.md) | [Read](docs/setup/interface-e-desenvolvimento.en.md) |
| Diagnóstico e plano inicial / Initial assessment and plan | [Ler](docs/harness-evolution/README.md) | [Read](docs/harness-evolution/README.en.md) |

Replica a experiência e a arquitetura de **Projetos** do Claude Chat (instruções, memória, contexto, chats e tarefas programadas) para **Claude Code**, **Gemini/Antigravity** e **opencode**.

Tudo roda localmente na sua máquina, com preservação total de privacidade. The backend and CLIs have no runtime dependencies; new UI screens are React islands built with Vite (see [ADR-011](docs/harness-evolution/03-decisions/ADR-011-frontend-react-typescript-vite.md)).

---

## 🚀 Comandos Rápidos

| Comando | Descrição |
|---|---|
| `npm run ui` | Inicia a interface web local em `http://localhost:4321` |
| `npm run ui:dev` | Igual ao `ui`, mas reinicia o servidor sozinho ao salvar arquivos de `ui/server`, `tools/lib` ou `tools/ds-docs` (usa o `--watch` do Node, sem dependências). Mudanças em `ui/public` só pedem recarregar o navegador (Ctrl+F5) |
| `npm run ui:dev:remote -- --pin 123456` | Igual ao `ui:dev`, mas com acesso remoto (`--remote`, escuta em 0.0.0.0). Passe `--pin` para o PIN não mudar a cada reinício; sem ele (ou com PIN de menos de 6 caracteres) um PIN novo é sorteado. A sessão do celular é um cookie assinado que vale até o servidor reiniciar: depois disso o celular pede o PIN de novo. O PIN do QR e do link do túnel vai no fragmento (`#pin=`), que não chega aos logs. O túnel (`npm run remote:tunnel`) é outro processo e continua de pé, mas fica alguns segundos sem resposta enquanto o servidor reinicia |
| `npm run sync` | Sincroniza conversas dos 3 motores (Claude, Gemini e opencode) para o harness |
| `npm run adopt -- --path <pasta>` | Adota um projeto já existente: detecta a stack e cria `instructions.md`, `memory.md` e o apelido de conversas (veja `docs/setup/05-adopt-existing-projects.md`) |
| `npm run export:context` | Exporta memórias, regras e tópicos para o contexto nativo do Claude Code e Gemini |
| `npm run export:claude-sessions` | Converte os chats do harness em sessões `.jsonl` para o `claude --resume` |
| `npm test` | Executa os testes automatizados da suíte (`node:test`) |
| `npm run check` | Valida a sintaxe e a integridade de todos os scripts |
| `npm run build:web` | Builds the React islands (`ui/web`) into `ui/public/dist` |
| `npm run dev:web` | Rebuilds the islands on save; run it next to `npm run ui:dev` and reload the browser |
| `npm run types:web` / `npm run lint:web` | TypeScript check and Biome lint of `ui/web` |
| `npm run e2e:web` | E2E of the island foundation in headless Edge (own server on port 4399) |

> 💡 **Guia Completo:** Para a documentação e parâmetros de todos os scripts do `package.json`, consulte **[docs/setup/COMANDOS.md](docs/setup/COMANDOS.md)**.

---

## 📚 Documentação

- 📋 **[docs/setup/COMANDOS.md](docs/setup/COMANDOS.md):** Catálogo detalhado com a descrição e parâmetros de todos os scripts do `package.json`.
- **Getting started (English):** [overview](docs/setup/01-overview.md), [installation](docs/setup/02-installation.md), [engines and credentials](docs/setup/03-engines-and-credentials.md), [first import, sync and export](docs/setup/04-first-sync.md), [adopting existing projects](docs/setup/05-adopt-existing-projects.md).
- **For AI agents:** [docs/agents/BOOTSTRAP.md](docs/agents/BOOTSTRAP.md) (setup and first sync) and [docs/agents/ADOPTION.md](docs/agents/ADOPTION.md) (adopting a project).
- 📐 **[docs/sdlc/README.md](docs/sdlc/README.md):** Especificação oficial de requisitos de software (SDLC), domínios de negócio (DDD), regras de negócio, RFs e RNFs.
- 🗺️ **[MAPA.md](MAPA.md):** Mapa arquitetural detalhado do código e das responsabilidades de cada arquivo.
- 📖 **[SETUP.md](SETUP.md):** Guia completo de instalação, arquitetura, importadores, rotinas programadas e restauração de contexto.
- 🤖 **[AGENTS.md](AGENTS.md):** Instruções de operação para agentes autônomos (Antigravity/Gemini e similares).
- 🧠 **[CLAUDE.md](CLAUDE.md):** Regras de memória, contexto e comportamento para o Claude Code.

---

## Créditos de terceiros

- Voz padrão da narração `faber-medium` (Piper, pt-BR): ajustada a partir da voz base Hi-Fi TTS, leitor 92, listada como [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) na [lista de uso comercial do Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md). O conjunto próprio da `faber` é CC0. A voz e o Piper (GPL-3.0) são instalados à parte, não vêm neste repositório.

## 🛠️ Restauração de PC / Nova Máquina

Se você restaurou seu computador ou clonou o harness em outra máquina:

1. **Restaurar memórias e regras nos agentes:**
   ```bash
   npm run export:context
   ```
2. **Reidratar o histórico de conversas do Claude Code:**
   ```bash
   npm run export:claude-sessions
   ```
3. **Continuar conversas anteriores:**
   ```bash
   claude --resume
   ```
