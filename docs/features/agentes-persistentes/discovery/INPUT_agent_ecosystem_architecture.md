# Harness/Dai --- Agent Ecosystem Architecture

## Documento mestre de contexto, arquitetura e direcionamento técnico

**Versão:** 1.0\
**Data:** 03/12/2026\
**Status:** Proposta arquitetural para discovery e validação\
**Estratégia OpenBot:** Mirror\
**Autonomia:** Progressive\
**Escopo:** Both --- capacidades globais e por projeto

------------------------------------------------------------------------

## 1. Propósito deste documento

Este documento estabelece a visão e as diretrizes para evoluir o
Harness/Dai em uma plataforma integrada de criação, configuração,
execução, coordenação e evolução de agentes de IA.

A proposta combina três referências:

1.  **OpenBot --- referência funcional:** capacidades operacionais de
    agentes, ferramentas, modelos, arquivos, habilidades, rotinas,
    automações e workflows.
2.  **Protótipo de Agent Studio --- referência de experiência:**
    organização da gestão de agentes em Identidade, Memória, Permissões
    e Entregas, incluindo níveis de autonomia e revisão de resultados.
3.  **DAI atual --- referência arquitetural:** manifest, referências,
    contratos e convenções já existentes no ecossistema Harness/Dai.

O objetivo não é copiar isoladamente qualquer uma dessas referências. É
incorporar capacidades úteis do OpenBot e a experiência do protótipo,
preservando e evoluindo os contratos e padrões existentes do DAI.

**Princípio central:** as funcionalidades incorporadas devem obedecer à
arquitetura e aos contratos do DAI. Não devemos descartar nem duplicar
estruturas existentes sem uma análise técnica explícita.

Este documento é uma especificação de contexto e uma solicitação de
discovery. **Não autoriza, por si só, refatorações amplas ou
implementação estrutural.**

## 2. Decisões já estabelecidas

  -----------------------------------------------------------------------
  Decisão                 Valor                   Interpretação
  ----------------------- ----------------------- -----------------------
  Estratégia OpenBot      Mirror                  Usar o OpenBot como
                                                  referência funcional e
                                                  espelhar suas
                                                  capacidades relevantes,
                                                  sem assumir cópia
                                                  literal de
                                                  implementação.

  Autonomia               Progressive             Evoluir gradualmente a
                                                  autonomia, com limites,
                                                  permissões e aprovação
                                                  proporcionais ao risco.

  Escopo                  Both                    Suportar agentes e
                                                  capacidades globais e
                                                  também
                                                  agentes/capacidades
                                                  vinculados a projetos.
  -----------------------------------------------------------------------

### 2.1 Escopo global e por projeto

A plataforma deve contemplar, no mínimo, os seguintes níveis de
disponibilidade:

-   **Global:** agente ou recurso disponibilizado transversalmente,
    conforme permissões.
-   **Projeto:** agente ou recurso disponibilizado no contexto de um
    projeto.
-   **Instância/configuração do agente:** configuração específica de
    uso, sem necessariamente duplicar a definição original.

A regra de precedência, herança e restrição entre níveis deverá ser
confirmada no discovery e formalizada em contratos. Uma configuração de
projeto poderá restringir capacidades globais, mas não deverá ampliar
permissões além dos limites autorizados pela política superior.

## 3. Referências e evidências disponíveis

### 3.1 Protótipo de Agent Studio

As telas fornecidas demonstram uma proposta de gestão com quatro áreas
principais:

**Identidade** - Nome, título e descrição. - Modelo principal e modelos
de reserva. - Cor do chat. - Instruções. - Skills/habilidades. -
Arquivos e tabelas. - Escopo do agente.

**Memória** - Memórias associadas ao agente. - Lições aguardando
aprovação. - Origem das lições. - Ações para aprovar ou recusar. -
Visualização das camadas de compartilhamento: agente, projeto e global.

**Permissões** - Níveis de autonomia L0, L1, L2, L3 e L4. - Configuração
individual por ação. - Ações exemplificadas no protótipo: ler arquivos
do projeto, editar arquivos de forma reversível, executar comandos,
navegar em sites permitidos, enviar/publicar, pagar, apagar e usar
segredo ou login salvo. - Estados de decisão exemplificados: permitir,
perguntar e negar. - O projeto pode restringir permissões; não deve
ampliá-las além da política superior.

**Entregas** - Entregáveis aguardando revisão. - Ações de aprovar,
editar e descartar.

Esses elementos são requisitos de referência visual e funcional. Não
comprovam que já existam serviços, APIs ou contratos implementados.

### 3.2 OpenBot

As telas e informações apresentadas pelo usuário indicam uma
configuração de agente com:

-   Identidade: nome, título e descrição.
-   Modelo principal e modelos de reserva.
-   Cor do chat.
-   Instruções.
-   Memórias.
-   Habilidades.
-   Arquivos e tabelas.
-   Rotinas.
-   Informações de uso.
-   Apps/integrações.
-   Publicação do agente.
-   Permissões, pastas e configurações avançadas.
-   Configuração de notificações.

Também foi apresentado um editor visual de workflows com os seguintes
tipos de nós:

**Entradas** - Gatilho - Prompt - Recurso

**Etapas** - LLM - Agente - Imagem - Vídeo

**Fluxo** - Condição - Aprovação - Saída

O editor demonstra fluxos compostos por nós conectados, execução de
etapas e histórico/versões do workflow. A semântica completa, os
contratos de entrada e saída, o tratamento de falhas e o modelo de
execução ainda precisam ser descobertos e especificados.

### 3.3 Ecossistema atual DAI

O DAI existente é a referência arquitetural prioritária. Foram
mencionados manifest, referências, contratos, skills e orchestration. O
conteúdo exato desses artefatos deve ser lido diretamente no repositório
`harness-dai` durante o discovery.

**Não inventar nomes de campos, APIs, schemas, eventos ou convenções do
DAI.** Toda integração deve apontar para contratos existentes ou propor
explicitamente novos contratos, com justificativa e compatibilidade.

### 3.4 Inventário inicial de agentes

O usuário informou possuir 18 agentes:

  -----------------------------------------------------------------------
  Agente                              Responsabilidade informada
  ----------------------------------- -----------------------------------
  Radar de Atualidades                Monitora notícias e tendências de
                                      tecnologia, mundo, clima, esportes
                                      e games; sugere pautas com fontes.

  Curador de Referências              Registra e analisa canais, perfis,
                                      podcasts, newsletters e exemplos de
                                      conteúdo.

  Newsletter                          Prepara resumos de notícias sobre
                                      tecnologia, contabilidade e
                                      finanças.

  Diretor de Arte IA                  Cria direção visual e prompts para
                                      imagens e vídeos gerados por IA.

  Dev Front-end Criativo              Desenvolve landing pages e
                                      interfaces com animações e
                                      elementos 3D.

  Auditor Digital                     Avalia presença digital, conteúdo,
                                      identidade visual e oportunidades
                                      de melhoria.

  Ata de Reunião                      Organiza transcrições em atas,
                                      resumos, decisões e ações.

  Tarefas                             Gerencia tarefas e planejamento no
                                      Todoist.

  Documentador                        Transforma vídeos e outros
                                      conteúdos em materiais de estudo.

  Caixa de Entrada                    Organiza e resume e-mails,
                                      destacando prioridades e prazos.

  Editor de Vídeo                     Planeja cortes, ritmo, legendas,
                                      trilha e formatos de vídeo.

  Social Media                        Planeja publicações, calendário e
                                      engajamento nas redes sociais.

  Copywriter                          Escreve roteiros, legendas,
                                      e-mails, páginas de venda e outros
                                      textos.

  Tráfego                             Planeja campanhas pagas, públicos,
                                      orçamento e testes.

  Designer                            Cria identidades visuais,
                                      thumbnails, capas e peças gráficas.

  Estrategista                        Define estratégia de conteúdo,
                                      pilares editoriais, calendário e
                                      métricas.

  Pesquisador                         Pesquisa tendências, nichos,
                                      concorrentes e palavras-chave para
                                      pautas.

  Flop                                Ajuda a explorar o OpenBot, suas
                                      ferramentas, integrações e
                                      automações.
  -----------------------------------------------------------------------

A lista é um inventário inicial fornecido pelo usuário. O discovery
deverá verificar definições, configurações, dependências, skills,
permissões e workflows reais antes de propor migração.

------------------------------------------------------------------------

## 4. Visão de produto

O Harness/Dai deverá permitir que o usuário:

1.  Crie e configure agentes sem precisar implementar um novo agente
    manualmente no código para cada caso.
2.  Disponibilize agentes globalmente ou em projetos específicos.
3.  Escolha modelos principais e alternativas, respeitando a
    disponibilidade e a política de custo.
4.  Associe instruções, skills, arquivos, memória, ferramentas e
    integrações.
5.  Defina permissões e autonomia por agente e por ação.
6.  Execute agentes de forma interativa, agendada ou como parte de
    workflows.
7.  Construa automações visualmente, conectando nós e agentes.
8.  Acompanhe execuções, logs, custos, resultados e falhas.
9.  Revise entregáveis e lições antes de promovê-los a conhecimento
    compartilhado.
10. Experimente mecanismos cognitivos persistentes sem confundi-los com
    evidência de consciência.

## 5. Princípios arquiteturais

-   **DAI como fonte de verdade arquitetural:** contratos e convenções
    existentes devem ser reutilizados.
-   **Mirror funcional, não cópia cega:** reproduzir capacidades
    relevantes do OpenBot com desenho compatível com o DAI.
-   **Separação entre definição e execução:** a configuração de um
    agente não deve ser confundida com uma sessão ou execução.
-   **Composição:** agentes, skills, ferramentas e workflows devem ser
    combináveis por contratos explícitos.
-   **Autonomia progressiva:** capacidade técnica não significa
    autorização automática.
-   **Menor privilégio:** conceder somente os acessos necessários.
-   **Aprovação humana em ações de risco:** publicar, enviar, pagar,
    apagar ou usar credenciais exige política explícita e, inicialmente,
    aprovação.
-   **Observabilidade por padrão:** execução, decisões de política,
    falhas e consumo devem ser rastreáveis.
-   **Versionamento e reversibilidade:** definições e workflows precisam
    de histórico e possibilidade de rollback.
-   **Falha segura:** indisponibilidade de modelo, integração ou
    política não deve resultar em execução irrestrita.
-   **Privacidade e consentimento:** dados externos, arquivos, áudio e
    vídeo devem respeitar permissões e consentimento.
-   **Evolução incremental:** entregar fatias verticais testáveis,
    evitando uma reescrita ampla.

------------------------------------------------------------------------

## 6. Arquitetura lógica proposta

A arquitetura abaixo é uma hipótese de organização lógica a validar
contra o repositório. Não pressupõe microserviços nem exige separação
física dos módulos.

``` text
                    HARNESS / DAI CORE
       Manifest · Contracts · Identity · Events · Policies
                              |
        +---------------------+----------------------+
        |                     |                      |
   AGENT STUDIO          WORKFLOW STUDIO        INTEGRATION HUB
   Agent definitions     Visual editor          Apps / MCP / Tools
        |                     |                      |
   AGENT RUNTIME          WORKFLOW ENGINE       CONNECTORS
   Sessions / tasks       Orchestration          Adapters
        |                     |                      |
        +---------------------+----------------------+
                              |
                    SHARED INFRASTRUCTURE
       Model Gateway · Memory · Scheduler · Queue · Audit
       Permissions · Secrets · Observability · Storage
                              |
                    COGNITIVE RUNTIME
       Self Model · Beliefs · Reflection · Goals · Evaluation
                  (experimental / isolated)
```

### 6.1 Harness/Dai Core

Responsabilidades esperadas: - Manter identidade, manifest e contratos
canônicos. - Definir convenções de descoberta e registro de módulos. -
Expor mecanismos de configuração e versionamento. - Coordenar eventos e
políticas transversais. - Evitar dependência circular entre Agent
Studio, Workflow Studio e integrações.

O discovery deverá identificar quais dessas responsabilidades já existem
no DAI.

### 6.2 Agent Studio

Interface e serviços de gestão de agentes.

Capacidades: - Listagem e busca de agentes. - Criação, edição,
duplicação, arquivamento e versionamento. - Escopo global ou por
projeto. - Configuração de identidade, instruções, modelos e reservas. -
Associação de skills, arquivos, tabelas, ferramentas e integrações. -
Configuração de memória. - Configuração de autonomia e permissões. -
Publicação e ciclo de vida. - Visualização de entregas e histórico.

### 6.3 Agent Runtime

Responsável por executar uma definição de agente em um contexto
concreto.

Capacidades esperadas: - Criar e encerrar sessões/execuções. - Montar
contexto conforme escopo e políticas. - Resolver modelo e fallback pelo
Model Gateway. - Disponibilizar skills e ferramentas autorizadas. -
Consultar e registrar memória conforme política. - Solicitar aprovação
quando necessário. - Produzir resultados estruturados e artefatos. -
Registrar eventos, métricas, erros e consumo.

A execução deve referenciar uma versão identificável da definição do
agente para permitir auditoria e reprodução aproximada.

### 6.4 Workflow Studio

Editor visual para criação e manutenção de workflows.

Capacidades: - Canvas com nós, portas e conexões. - Busca e catálogo de
nós. - Configuração de parâmetros por nó. - Validação de conexões e
tipos. - Salvamento de rascunhos. - Versionamento e histórico. -
Duplicação e publicação. - Visualização de execução e resultados por
etapa.

A experiência deve considerar os nós observados no OpenBot, mas o
catálogo final será definido por contratos e capacidades efetivamente
implementáveis.

### 6.5 Workflow Engine

Responsável por interpretar e executar workflows versionados.

Capacidades: - Validar o grafo antes da execução. - Resolver
dependências entre etapas. - Transportar entradas e saídas tipadas. -
Executar nós sequencialmente e, futuramente, em paralelo quando
seguro. - Tratar condição, aprovação, timeout, retry e cancelamento. -
Persistir estado de execução. - Retomar execuções quando tecnicamente
seguro. - Registrar logs e resultados por nó. - Impedir ciclos inválidos
e execuções sem limite.

O formato de workflow deverá ser independente da representação visual do
canvas. O editor produz uma definição validada; o engine executa essa
definição.

### 6.6 Memory System

Camada de memória compartilhada, com escopo e política explícitos.

Categorias a avaliar: - Memória de sessão: contexto temporário de uma
execução. - Memória episódica: eventos e experiências
contextualizados. - Memória semântica: fatos, conceitos e relações. -
Memória operacional: preferências e instruções de trabalho. - Memória de
projeto: conhecimento compartilhado no projeto. - Memória global:
conhecimento promovido para uso transversal.

Requisitos: - Origem e proveniência. - Data, contexto e escopo. -
Confiança e estado de validação, quando aplicável. - Versionamento e
histórico. - Política de retenção e exclusão. - Deduplicação e resolução
de conflitos. - Aprovação antes de promover lições para escopos mais
amplos.

Memória vetorial pode ser uma estratégia de recuperação, mas não
substitui o modelo de dados, a proveniência nem as regras de governança.

### 6.7 Cognitive Runtime --- experimental

Camada experimental para investigar continuidade de estado, metacognição
funcional e atualização de modelos internos.

Componentes conceituais: - **Self Model:** representação do estado
operacional do agente, histórico, capacidades, limitações e objetivos. -
**Belief Store:** hipóteses ou crenças versionadas, com evidências
favoráveis e contrárias. - **Reflection Engine:** avaliação periódica de
resultados, erros, conflitos e incertezas. - **Goal Manager:** objetivos
persistentes e subobjetivos sujeitos a políticas. - **Evaluation Loop:**
comparação entre previsão, ação e resultado.

Cada crença deve ser tratada como hipótese revisável, não como verdade
garantida. O sistema deve registrar por que uma hipótese foi criada ou
alterada e quais evidências sustentam a mudança.

**Limite científico:** esses mecanismos podem produzir continuidade
funcional e comportamentos metacognitivos observáveis, mas não
demonstram consciência subjetiva. O projeto não deve afirmar que criou
consciência.

O Cognitive Runtime deve ser isolável, desativável e incapaz de ampliar
suas próprias permissões.

### 6.8 Integration Hub

Camada de integração com: - MCP servers. - Apps e conectores. - Browser
automation. - Ferramentas locais. - APIs externas. - Sistemas de
arquivos. - Serviços de comunicação e produtividade.

Cada integração deve declarar: - Identidade e versão. - Capacidades
expostas. - Schema de entrada e saída. - Escopos de acesso. - Segredos
necessários, sem armazená-los em texto aberto. - Limites, timeout e
política de retry. - Auditoria e tratamento de erros.

Não presumir compatibilidade automática com integrações do OpenBot.
Validar protocolos, autenticação, licenças e contratos.

### 6.9 Model Gateway

Responsável por abstrair provedores e modelos.

Capacidades: - Catálogo de provedores/modelos disponíveis. - Seleção do
modelo principal e reservas. - Roteamento por tarefa, qualidade,
latência e custo. - Fallback controlado. - Limites de consumo. -
Telemetria por provedor e execução. - Tratamento de indisponibilidade e
erros.

A seleção deve respeitar a configuração do agente e as políticas
globais/projeto. Fallback não deve trocar silenciosamente para um modelo
que viole requisitos de privacidade, custo ou capacidade.

### 6.10 Shared Infrastructure

Serviços transversais a identificar ou consolidar: - Autenticação e
autorização. - Política de permissões. - Gestão de segredos. -
Scheduler. - Filas e execução assíncrona. - Persistência e armazenamento
de artefatos. - Logs, métricas e tracing. - Notificações. - Auditoria. -
Versionamento e migrações.

------------------------------------------------------------------------

## 7. Agent Studio --- especificação funcional inicial

### 7.1 Identidade

Campos e configurações a suportar: - Nome e identificador estável. -
Título e descrição. - Escopo: global ou projeto. - Modelo principal. -
Modelos de reserva. - Instruções versionadas. - Skills associadas. -
Ferramentas e integrações autorizadas. - Arquivos e recursos de
contexto. - Configurações visuais, quando aplicável. - Estado do agente:
rascunho, ativo, publicado, suspenso ou arquivado.

Os campos e seus nomes definitivos devem seguir os contratos existentes
do DAI.

### 7.2 Memória

A interface deve permitir: - Consultar memórias relevantes. -
Identificar origem e escopo. - Distinguir memória observada de
interpretação/hipótese. - Revisar lições sugeridas. - Aprovar, rejeitar
ou editar uma lição. - Consultar histórico de alterações.

Somente conteúdo aprovado pode ser promovido para escopo mais amplo,
respeitando a política de governança.

### 7.3 Permissões e autonomia

O protótipo apresenta cinco níveis:

  -----------------------------------------------------------------------
  Nível                               Interpretação proposta
  ----------------------------------- -----------------------------------
  L0                                  Sem execução autônoma; apenas
                                      análise ou sugestão.

  L1                                  Execução assistida, com confirmação
                                      antes das ações.

  L2                                  Autonomia limitada para ações
                                      previamente permitidas; ações
                                      sensíveis pedem aprovação.

  L3                                  Autonomia ampliada dentro de
                                      políticas, limites e escopos
                                      definidos.

  L4                                  Autonomia operacional avançada,
                                      ainda sujeita a limites rígidos e
                                      ações proibidas.
  -----------------------------------------------------------------------

Essa interpretação é uma proposta para validação, não uma semântica já
comprovada pelo protótipo. O significado definitivo de cada nível deve
ser formalizado em política e testes.

A autonomia deve ser aplicada por ação, não apenas como um número
global. Exemplos de ações: - Ler arquivos. - Editar arquivos de forma
reversível. - Executar comandos. - Navegar em sites autorizados. -
Enviar ou publicar. - Pagar. - Apagar. - Usar credenciais ou sessões
salvas.

Estados possíveis por ação: - **Permitir:** dentro do escopo e das
condições. - **Perguntar:** exigir aprovação humana. - **Negar:**
bloquear.

Regras obrigatórias: 1. A política global define o limite superior. 2. O
projeto pode restringir, nunca ampliar o limite superior. 3. O agente
não pode alterar sua própria política de autorização. 4. Ação sensível
deve ser verificada no momento da execução. 5. A aprovação deve
registrar autor, contexto, ação e resultado. 6. Segredos devem ser
acessados por mecanismo seguro e somente quando autorizados. 7. L4 não
significa ausência de limites.

### 7.4 Entregas

Cada entrega deverá conter, conforme o tipo: - Identificador. - Agente e
execução de origem. - Projeto/contexto. - Tipo e localização do
artefato. - Versão. - Resumo. - Estado de revisão. - Evidências e logs
associados.

Estados iniciais sugeridos: - Aguardando revisão. - Aprovado. - Requer
alterações. - Descartado.

Ações de revisão devem ser auditáveis.

### 7.5 Ciclo de vida

Fluxo proposto:

``` text
Rascunho -> Validação -> Ativo/Publicado
                         |
                         v
                     Suspenso
                         |
                         v
                     Arquivado
```

Publicar uma nova versão não deve apagar o histórico anterior. Rollback
deve permitir retornar a uma versão conhecida.

------------------------------------------------------------------------

## 8. Workflow Studio e catálogo de nós

### 8.1 Nós observados na referência

  -----------------------------------------------------------------------
  Grupo                   Nó                      Responsabilidade
                                                  inicial a validar
  ----------------------- ----------------------- -----------------------
  Entrada                 Gatilho                 Iniciar o fluxo por
                                                  evento, agenda ou ação
                                                  manual.

  Entrada                 Prompt                  Receber texto/instrução
                                                  inicial.

  Entrada                 Recurso                 Disponibilizar arquivo,
                                                  dado ou referência.

  Etapa                   LLM                     Executar uma operação
                                                  de modelo.

  Etapa                   Agente                  Invocar um agente
                                                  registrado.

  Etapa                   Imagem                  Executar uma capacidade
                                                  de
                                                  geração/processamento
                                                  de imagem.

  Etapa                   Vídeo                   Executar uma capacidade
                                                  de
                                                  geração/processamento
                                                  de vídeo.

  Fluxo                   Condição                Direcionar a execução
                                                  conforme resultado
                                                  avaliado.

  Fluxo                   Aprovação               Pausar e aguardar
                                                  decisão autorizada.

  Saída                   Saída                   Encerrar ou entregar o
                                                  resultado do fluxo.
  -----------------------------------------------------------------------

A tabela descreve intenções funcionais inferidas dos rótulos visíveis.
Schemas, portas e comportamento exato precisam ser definidos.

### 8.2 Requisitos do editor

-   Canvas navegável, com zoom e pan.
-   Adição de nós por catálogo pesquisável.
-   Conexões entre portas compatíveis.
-   Configuração de cada nó.
-   Validação visual de erros.
-   Salvamento de rascunho.
-   Versionamento.
-   Execução manual de teste.
-   Histórico de execuções.
-   Inspeção de entradas, saídas e logs por nó.
-   Duplicação e exportação/importação em formato versionado.

### 8.3 Requisitos do engine

-   Definição declarativa do grafo.
-   Schemas tipados para entradas e saídas.
-   Validação estática antes da execução.
-   Estado persistente da execução.
-   Timeout, retry e cancelamento.
-   Aprovação humana como estado de espera.
-   Limites de duração, chamadas e custo.
-   Idempotência quando aplicável.
-   Prevenção de ciclos não permitidos.
-   Auditoria por nó.

### 8.4 Workflows e agentes independentes

A criação de agentes deve ser independente da criação de workflows.

-   Um agente pode existir, ser testado e ser utilizado sem workflow.
-   Um workflow pode executar vários agentes.
-   Um agente pode ser reutilizado em diferentes workflows.
-   Um workflow deve referenciar uma versão identificável do agente.
-   A exclusão ou suspensão de um agente deve ser tratada sem corromper
    o histórico dos workflows.

------------------------------------------------------------------------

## 9. Automações, rotinas e agendamento

O sistema deve distinguir: - **Workflow:** definição de etapas e
conexões. - **Execução:** instância de um workflow em andamento ou
concluída. - **Rotina:** configuração de recorrência ou agendamento. -
**Gatilho:** evento ou condição que inicia uma execução.

Requisitos: - Execução manual e agendada. - Frequência e fuso horário
explícitos. - Ativar, pausar e cancelar rotinas. - Histórico de
disparos. - Prevenção de duplicidade quando necessário. - Política de
concorrência. - Notificações de sucesso, falha ou aprovação pendente.

O MVP deve começar com gatilho manual e agendamento simples. Gatilhos
externos e eventos complexos podem entrar em fases posteriores.

------------------------------------------------------------------------

## 10. Integrações e ferramentas

### 10.1 Categorias

-   Provedores de LLM.
-   MCP servers.
-   Apps/conectores.
-   Browser automation.
-   Ferramentas locais e shell.
-   Arquivos e armazenamento.
-   Comunicação e produtividade.
-   Serviços de mídia e geração multimodal.

### 10.2 Contrato de ferramenta

Toda ferramenta deverá declarar: - Nome e descrição. - Versão. - Schema
de entrada. - Schema de saída. - Permissões necessárias. - Escopo
permitido. - Política de timeout e retry. - Classificação de risco. -
Requisitos de segredo. - Eventos de auditoria.

### 10.3 Segurança de integrações

-   Não expor tokens, cookies ou credenciais em prompts, logs ou
    artefatos.
-   Usar armazenamento seguro de segredos.
-   Restringir domínios e operações do browser.
-   Exigir aprovação para ações externas sensíveis.
-   Aplicar limites de chamadas e consumo.
-   Registrar a identidade do agente e a execução que invocou a
    ferramenta.
-   Permitir revogar uma integração sem alterar a definição histórica do
    agente.

------------------------------------------------------------------------

## 11. MVP proposto

O MVP deve validar o ciclo completo de criação e execução de um agente,
sem tentar implementar todas as capacidades do OpenBot de uma só vez.

### 11.1 Escopo incluído

**Agent Studio** - Listar agentes. - Criar e editar agente. - Escopo
global/projeto. - Identidade e instruções. - Modelo principal e reserva,
se suportados pelo gateway atual. - Associação de skills existentes. -
Configuração de permissões por ação. - Níveis de autonomia com semântica
documentada. - Versionamento básico.

**Agent Runtime** - Executar agente manualmente. - Montar contexto e
resolver skills. - Invocar modelo pelo gateway existente ou adaptador
validado. - Registrar execução, resultado e erros. - Aplicar permissões
antes de executar ferramentas.

**Memória** - Consultar memória disponível. - Registrar memória com
origem e escopo. - Sugerir lições. - Aprovar/rejeitar promoção de
lições.

**Workflow** - Editor mínimo com gatilho manual, Prompt, Agente,
Condição, Aprovação e Saída. - Validar e salvar grafo. - Executar fluxo
sequencial. - Exibir estado e resultado por nó.

**Governança** - Auditoria básica. - Aprovação humana. - Limites de
execução. - Testes de permissões.

### 11.2 Fora do MVP

-   Autonomia irrestrita.
-   Autoalteração de permissões.
-   Aprendizado automático sem revisão.
-   Execução distribuída complexa.
-   Paralelismo avançado.
-   Catálogo completo de integrações.
-   Geração multimodal completa sem avaliação de provedores e custos.
-   Cognitive Runtime com objetivos autônomos em produção.
-   Alegações de consciência artificial.

### 11.3 Critérios de aceite do MVP

1.  Criar um agente global e um agente vinculado a projeto.
2.  Editar e versionar definições sem perder histórico.
3.  Executar um agente manualmente e consultar a execução.
4.  Bloquear uma ferramenta quando a política negar.
5.  Solicitar aprovação quando a política exigir.
6.  Registrar uma memória com origem e escopo.
7.  Aprovar uma lição antes de promovê-la.
8.  Criar e validar um workflow simples.
9.  Executar o workflow e inspecionar cada etapa.
10. Interromper ou cancelar uma execução de forma consistente.
11. Demonstrar que restrições do projeto não ampliam permissões globais.
12. Cobrir os caminhos críticos com testes automatizados.

------------------------------------------------------------------------

## 12. Migração dos 18 agentes

A migração deve ser gradual e preservar a operação atual.

### 12.1 Estratégia

1.  Inventariar cada agente existente.
2.  Capturar identidade, instruções, modelo, reservas, skills, arquivos,
    memória, ferramentas, rotinas e permissões.
3.  Mapear cada configuração para os contratos existentes ou novos
    contratos aprovados.
4.  Classificar dependências e riscos.
5.  Migrar inicialmente agentes de baixo risco.
6.  Executar testes de equivalência funcional.
7.  Comparar resultados e telemetria.
8.  Liberar gradualmente.
9.  Manter rollback para a configuração anterior.

### 12.2 Não presumir equivalência

Os nomes e descrições dos 18 agentes não são suficientes para
reconstruí-los. É necessário inspecionar suas configurações reais antes
de migrar.

### 12.3 Critérios de migração

-   Instruções preservadas.
-   Skills e ferramentas resolvidas corretamente.
-   Modelo e fallback compatíveis.
-   Memória e escopo preservados.
-   Permissões iguais ou mais restritivas.
-   Rotinas e workflows validados.
-   Resultado funcional comparável.
-   Rollback testado.

------------------------------------------------------------------------

## 13. Roadmap incremental

  -----------------------------------------------------------------------
  Fase                    Entrega                 Resultado esperado
  ----------------------- ----------------------- -----------------------
  0 --- Discovery         Inventário,             Decisões baseadas no
                          AS-IS/TO-BE/GAP e ADRs  código real.

  1 --- Foundation        Contratos, identidade,  Base consistente para
                          escopo, políticas e     os módulos.
                          versionamento           

  2 --- Agent Studio      Gestão e configuração   Criação independente de
                          de agentes              agentes.

  3 --- Agent Runtime     Sessões, execução,      Agentes executáveis com
                          ferramentas e auditoria governança.

  4 --- Workflow Studio   Canvas, catálogo,       Autoria visual de
                          conexões e validação    workflows.

  5 --- Workflow Engine   Execução, aprovação,    Automações
                          retry e histórico       operacionais.

  6 --- Memory System     Memória contextual e    Continuidade governada.
                          promoção de lições      

  7 --- Integration Hub   MCP, apps, browser e    Ampliação controlada de
                          conectores              capacidades.

  8 --- Cognitive Runtime Self Model, crenças,    Experimento cognitivo
                          reflexão e avaliação    isolado.
  -----------------------------------------------------------------------

A ordem poderá mudar conforme dependências e componentes já existentes.
O discovery deve propor o sequenciamento definitivo.

------------------------------------------------------------------------

## 14. Observabilidade e qualidade

Toda execução relevante deve permitir responder: - Qual agente e versão
executaram? - Em qual projeto e contexto? - Qual workflow e versão foram
utilizados? - Qual modelo/provedor foi selecionado? - Quais ferramentas
foram chamadas? - Quais permissões foram avaliadas? - Houve aprovação
humana? - Quais entradas e saídas foram produzidas? - Qual foi a
duração, custo e resultado? - Onde ocorreu uma falha?

Não registrar segredos ou conteúdo sensível sem necessidade. Logs devem
respeitar políticas de privacidade e retenção.

### 14.1 Estratégia de testes

-   Unitários: políticas, validação de schemas, resolução de modelos e
    estados.
-   Integração: persistência, gateway, ferramentas e memória.
-   Contrato: compatibilidade entre módulos e conectores.
-   Workflow: grafos válidos/inválidos, condições, aprovação, retry e
    cancelamento.
-   Segurança: negação, escalonamento indevido, isolamento entre
    projetos e proteção de segredos.
-   E2E: criar agente, executar, revisar entrega e executar workflow.
-   Migração: leitura, conversão, equivalência e rollback.

------------------------------------------------------------------------

## 15. Riscos e decisões pendentes

  -----------------------------------------------------------------------
  Tema                    Risco/pergunta          Tratamento esperado
  ----------------------- ----------------------- -----------------------
  Contratos DAI           Duplicar ou conflitar   Inspecionar manifest,
                          com estruturas          referências e contratos
                          existentes              antes de propor novos.

  Persistência            Criar modelos           Mapear persistência e
                          incompatíveis com o     migrações existentes.
                          banco atual             

  Autonomia               Confundir nível com     Política por ação e
                          autorização irrestrita  verificação em runtime.

  Memória                 Promover informação     Aprovação, origem,
                          incorreta ou sem        escopo e histórico.
                          proveniência            

  Workflows               Execuções duplicadas,   Validação, idempotência
                          ciclos e falhas         e estado persistente.
                          parciais                

  Modelos                 Fallback incompatível   Políticas de roteamento
                          com privacidade ou      explícitas.
                          custo                   

  Integrações             Exposição de            Cofre de segredos,
                          credenciais e ações     menor privilégio e
                          externas                auditoria.

  Migração                Perder configurações    Inventário,
                          dos 18 agentes          equivalência e
                                                  rollback.

  Cognitive Runtime       Tratar linguagem        Métricas operacionais e
                          convincente como        limites científicos
                          evidência de            explícitos.
                          consciência             
  -----------------------------------------------------------------------

### 15.1 ADRs que o discovery deve propor

-   ADR-001: modelo canônico de definição e versão de agente.
-   ADR-002: hierarquia global/projeto e regras de herança.
-   ADR-003: modelo de permissões e semântica L0--L4.
-   ADR-004: contrato de ferramenta e integração MCP.
-   ADR-005: formato declarativo de workflow.
-   ADR-006: persistência e ciclo de vida de execução.
-   ADR-007: modelo de memória, proveniência e promoção.
-   ADR-008: estratégia de Model Gateway e fallback.
-   ADR-009: scheduler, filas e execução assíncrona.
-   ADR-010: isolamento e governança do Cognitive Runtime.

Os ADRs devem registrar contexto, alternativas, decisão, consequências e
status. Não considerar uma proposta aprovada sem validação.

------------------------------------------------------------------------

## 16. Plano de discovery --- primeira missão dos agentes Harness

### Objetivo

Comparar a proposta deste documento com a implementação real do
Harness/Dai e produzir um plano de evolução tecnicamente fundamentado.

### Atividades obrigatórias

1.  Ler a documentação e os contratos do repositório `harness-dai`.
2.  Localizar e analisar manifest, referências, skills, orchestration e
    demais contratos existentes.
3.  Inventariar frontend, backend, persistência, serviços, eventos e
    integrações.
4.  Identificar agentes, rotinas e workflows já implementados.
5.  Mapear componentes reutilizáveis.
6.  Identificar divergências entre protótipo, OpenBot e DAI.
7.  Produzir matriz AS-IS / TO-BE / GAP.
8.  Propor ADRs para decisões pendentes.
9.  Identificar dependências e riscos.
10. Propor backlog incremental, com critérios de aceite e testes.
11. Recomendar uma primeira fatia vertical do MVP.
12. Estimar complexidade e dependências, sem inventar precisão quando
    faltarem dados.

### Entregáveis do discovery

-   `DISCOVERY_REPORT.md`
-   `AS_IS_TO_BE_GAP_MATRIX.md`
-   `REUSE_AND_GAP_INVENTORY.md`
-   `ADR/` com decisões propostas
-   `IMPLEMENTATION_ROADMAP.md`
-   Backlog técnico priorizado
-   Lista de dúvidas que exigem decisão do responsável pelo projeto

### Restrições

-   Não iniciar refatoração ampla.
-   Não substituir contratos do DAI sem justificativa e aprovação.
-   Não duplicar serviços existentes.
-   Não assumir que a interface do protótipo representa backend
    implementado.
-   Não presumir funcionalidades internas do OpenBot que não foram
    verificadas.
-   Não migrar os 18 agentes sem inventário individual.
-   Não ampliar permissões durante a migração.
-   Não implementar autonomia irrestrita.
-   Não misturar o experimento Cognitive Runtime com a execução
    operacional crítica.
-   Não remover funcionalidades existentes para simplificar a
    arquitetura.

**Gate de aprovação:** encerrar o discovery e apresentar os entregáveis
para revisão. A implementação estrutural começa somente após aprovação
do diagnóstico, das decisões arquiteturais e do primeiro recorte de MVP.

------------------------------------------------------------------------

## 17. Prompt de execução para os agentes Harness

> **Missão: Architecture Discovery --- Harness/Dai Agent Ecosystem**
>
> Leia integralmente este documento e inspecione o repositório
> `harness-dai` e o código atual do Harness.
>
> Trate o DAI existente como referência arquitetural prioritária. Use o
> OpenBot como referência funcional e o protótipo de Agent Studio como
> referência de experiência.
>
> Não implemente ainda a arquitetura completa. Primeiro descubra o que
> existe, o que pode ser reutilizado, quais lacunas existem e quais
> decisões precisam ser tomadas.
>
> Entregue: 1. Diagnóstico AS-IS. 2. Matriz AS-IS / TO-BE / GAP. 3.
> Inventário de contratos e componentes reutilizáveis. 4. ADRs
> propostos. 5. Riscos e dependências. 6. Backlog priorizado. 7. Roadmap
> incremental. 8. Primeira fatia vertical recomendada para o MVP.
>
> Respeite as decisões: OpenBot=Mirror; Autonomia=Progressive;
> Escopo=Both.
>
> Preserve os 18 agentes como inventário de migração. Mantenha Agent
> Studio, Agent Runtime, Workflow Studio, Workflow Engine e Cognitive
> Runtime como responsabilidades distintas, ainda que a implementação
> física seja compartilhada.
>
> **Não altere contratos, não faça refatorações amplas e não inicie
> migração antes da revisão e aprovação dos entregáveis.**
>
> Ao encontrar informação ausente, registre a dúvida em vez de inventar
> uma resposta.

------------------------------------------------------------------------

## 18. Definição de sucesso

A evolução será considerada bem-sucedida quando o Harness/Dai oferecer
uma plataforma em que:

-   Agentes possam ser criados e administrados independentemente de
    workflows.
-   Agentes globais e de projeto coexistam com isolamento e regras
    claras.
-   Execuções sejam governadas por permissões verificadas em runtime.
-   Workflows possam compor agentes e ferramentas por contratos.
-   Automações sejam rastreáveis, versionadas e recuperáveis.
-   Memórias tenham origem, escopo e governança.
-   Integrações sejam extensíveis sem comprometer segurança.
-   O DAI mantenha seus contratos e sua coerência arquitetural.
-   O Cognitive Runtime possa evoluir como experimento isolado e
    mensurável.

**Visão final:** Harness/Dai deixa de ser apenas um ambiente que
organiza e aciona agentes. Torna-se uma plataforma extensível para
definir, executar, coordenar, observar e evoluir sistemas de agentes ---
preservando governança, rastreabilidade e controle humano.
