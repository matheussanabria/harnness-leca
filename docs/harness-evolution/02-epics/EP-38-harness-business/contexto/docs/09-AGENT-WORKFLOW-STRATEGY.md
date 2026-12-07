# 09 — Agent and Workflow Strategy

## 1. Diretriz

Os papéis abaixo são capacidades lógicas. Não significa que cada papel precise ser um agente autônomo separado. Preferir composição de skills, tools e workflows no runtime existente do Harness/Dai.

## 2. Papéis candidatos

| Papel | Responsabilidade |
|---|---|
| Business Orchestrator | Entender objetivo, planejar e coordenar workflow |
| Market Scout | Planejar e executar descoberta dentro das fontes permitidas |
| Data Enricher | Complementar dados e registrar proveniência |
| Entity Resolver | Sugerir correspondência e duplicidade com explicação |
| Digital Auditor | Avaliar websites e evidências digitais |
| Social Analyst | Analisar perfis/canais permitidos e seus sinais |
| Opportunity Analyst | Cruzar evidências, segmento e catálogo de serviços |
| Lead Qualifier | Aplicar critérios configurados e justificar prioridade |
| Sales Strategist | Recomendar estratégia e próximo passo |
| Sales Copywriter | Preparar mensagens contextualizadas |
| Reporting Analyst | Produzir relatórios e análises de desempenho |

## 3. Workflow canônico

`Plan → Discover → Normalize → Resolve → Enrich → Audit → Analyze → Qualify → Human Review → CRM Update → Engage (approved) → Measure`

Cada etapa deve:
- possuir entrada e saída tipadas;
- ser idempotente quando possível;
- registrar estado e evidências;
- suportar retry e falha parcial;
- respeitar timeout, quota e custo;
- ser observável;
- validar permissões.

## 4. Separação de responsabilidades

- Ferramentas determinísticas executam chamadas, validações e cálculos.
- Agentes interpretam contexto, planejam e sintetizam.
- Workflow controla ordem, estado, retry e aprovação.
- Políticas controlam permissões, dados e ações.
- Usuário aprova decisões de impacto externo.

Não delegar a um LLM a garantia de isolamento, validação de autorização, cálculo financeiro ou enforcement de políticas.

## 5. Contratos de saída sugeridos

### Discovery result
- scanId;
- area;
- provider;
- status;
- records;
- coverageNotes;
- errors;
- costEstimate;
- provenance.

### Opportunity assessment
- subjectId;
- serviceId;
- scoreType;
- score;
- confidence;
- evidence[];
- missingData[];
- rationale;
- recommendedNextAction;
- model/config version.

### Sales draft
- leadId;
- channel;
- objective;
- evidenceReferences[];
- draft;
- riskFlags[];
- approvalRequired.

Os contratos finais devem seguir os padrões encontrados no Dai.

## 6. Human-in-the-loop

Exigir aprovação para:
- criar ou alterar contato externo quando houver risco de erro;
- enviar e-mail, mensagem ou realizar chamada automatizada;
- publicar conteúdo;
- alterar estágio comercial em massa;
- exportar dados sensíveis;
- ações com custo relevante.

## 7. Avaliação de qualidade

Criar datasets de teste com exemplos positivos, negativos, ambíguos e incompletos. Medir precisão de deduplicação, qualidade de classificação, explicabilidade, taxa de revisão humana e alucinação factual.
