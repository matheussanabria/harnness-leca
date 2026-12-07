# 04 — Domain Model

## 1. Princípios

O modelo deve distinguir o local físico, a pessoa jurídica/organização, o registro retornado por um provedor e a entidade comercial criada no workspace. Não transformar cada conceito em tabela automaticamente; validar cardinalidades e persistência no discovery.

## 2. Conceitos centrais

| Conceito | Responsabilidade |
|---|---|
| Tenant | Limite de isolamento SaaS |
| Workspace | Contexto operacional e configurações de uma equipe |
| User / Membership | Identidade e participação com permissões |
| SearchArea | Área geográfica consultada |
| ScanJob | Execução de descoberta, parâmetros e estado |
| Provider | Fonte externa e sua configuração |
| ProviderRecord | Observação retornada por uma fonte |
| Establishment | Local físico/negócio identificado |
| Organization | Empresa ou entidade responsável |
| EntityRelationship | Relação entre estabelecimentos e organizações |
| DigitalProfile | Site, rede social ou perfil público identificado |
| Evidence | Observação com origem, data, confiança e licença |
| AuditRun / AuditFinding | Execução e achados de auditoria |
| ServiceCatalogItem | Serviço que o workspace oferece |
| Segment | Segmento-alvo e critérios de classificação |
| Opportunity | Hipótese de oportunidade associada a negócio e oferta |
| Lead | Registro de prospecção dentro de um workspace |
| Contact | Pessoa/canal de contato, com controles de privacidade |
| Deal | Negociação comercial |
| Activity / Interaction | Ligação, reunião, mensagem, nota, tarefa ou evento |
| Pipeline / Stage | Fluxo comercial configurável |
| Score / ScoreExplanation | Resultado e fatores explicativos |
| Report | Relatório gerado e versão dos dados usados |

## 3. Distinções obrigatórias

### Establishment vs Organization
Um estabelecimento representa uma unidade/local. Uma organização representa a empresa responsável. Uma organização pode operar vários estabelecimentos; um estabelecimento pode mudar de operador ao longo do tempo. Não assumir relação 1:1.

### ProviderRecord vs Establishment
ProviderRecord é a resposta observada de uma fonte. Establishment é a entidade interna reconciliada. Preservar o registro original ou uma representação permitida pela licença, sem violar políticas de retenção.

### Opportunity vs Lead vs Deal
- Opportunity: hipótese de que existe uma necessidade compatível com uma oferta.
- Lead: unidade de trabalho comercial que alguém decide acompanhar.
- Deal: negociação em andamento, com valor/etapa/resultado.

Uma oportunidade pode não virar lead; um lead pode ter múltiplas oportunidades; um deal pode agrupar produtos/serviços conforme regras futuras.

## 4. Evidência e proveniência

Toda informação externa deve, quando permitido, registrar:
- fonte/provedor;
- identificador externo;
- URL ou referência de origem quando aplicável;
- data de coleta e data de atualização;
- método de coleta;
- escopo/licença/termos aplicáveis;
- nível de confiança;
- status de verificação;
- prazo de retenção ou regra de expiração.

## 5. Scoring

Não criar um score único universal. Três dimensões candidatas:
- **Digital Maturity:** qualidade observável da presença digital.
- **Business Opportunity:** compatibilidade entre negócio, contexto e serviço ofertado.
- **Sales Readiness:** sinais de que o lead está pronto para abordagem.

Cada score deve possuir versão de configuração, pesos, critérios, evidências, explicação, confiança e campos ausentes. Score não deve afirmar fatos que não foram observados.

## 6. Pipeline inicial candidato

`Identificado → Qualificação → Aprovado → Primeiro contato → Em conversa → Diagnóstico → Proposta → Negociação → Convertido / Perdido`

Etapas devem ser configuráveis por workspace. Registrar motivo de perda e histórico de transições.
