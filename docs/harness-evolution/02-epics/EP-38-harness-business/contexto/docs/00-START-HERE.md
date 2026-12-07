# 00 — Start Here: instruções para agentes

## Missão

Investigar e preparar a evolução do Harness com um módulo de inteligência comercial e geográfica chamado **Harness Business**. O objetivo é transformar áreas e segmentos de mercado em oportunidades qualificadas, auditáveis e acionáveis, conectando descoberta, análise digital e operação comercial.

## O que o produto pretende ser

Uma plataforma de:
- Geographic Business Discovery;
- Market Intelligence;
- Digital Presence Intelligence;
- Opportunity Intelligence;
- Lead Management e CRM;
- Sales Copilot e automação assistida.

Não reduzir o produto a um mapa com pins, um scraper de empresas ou um CRM genérico.

## Decisões já definidas pelo responsável

| Tema | Definição |
|---|---|
| Mercado | `both`: uso interno e potencial produto SaaS |
| Escopo de produto | `complete`: scanner, inteligência, auditoria e CRM mapeados desde o início |
| Estratégia de provedores | `research`: comparar fontes antes de selecionar |
| Estratégia de entrega | incremental, com visão completa |
| Integração | nativa ao Harness, reutilizando Harness Core e Dai |
| Ações externas | aprovação humana inicialmente |
| CRM | CRM próprio do produto, sujeito à análise de capacidades existentes |
| Scoring | configurável por segmento e catálogo de serviços |

## O que ainda não está decidido

- Provedor geográfico principal e estratégia de fallback.
- Banco e estratégia geoespacial definitivos.
- Arquitetura final após inspeção do repositório.
- Estratégia definitiva de autenticação, RBAC e multi-tenancy.
- Modelo comercial, planos, billing e limites SaaS.
- Provedores de redes sociais, enriquecimento e comunicação.
- Política final de retenção por fonte, após análise de licenças e contratos.

## Regras inegociáveis para o discovery

1. Inspecione o repositório real antes de propor mudanças.
2. Não invente módulos, endpoints, tabelas, hooks, eventos, agentes ou APIs.
3. Não presuma que o Harness possui uma capacidade só porque seria conveniente.
4. Identifique o que existe, o que está parcial, o que falta e o que não deve ser duplicado.
5. Reutilize os padrões, contratos, componentes e serviços existentes.
6. Toda integração externa deve ser avaliada por cobertura, custo, licença, retenção, limites e qualidade.
7. Dados ausentes não provam inexistência. Ex.: não encontrar um Instagram não significa que a empresa não possua perfil.
8. Nenhuma ação externa de contato deve ser disparada sem autorização humana.
9. Separe fatos observados, hipóteses, recomendações e decisões.
10. Não implemente antes do gate de arquitetura.

## Resultado esperado da primeira execução

O primeiro trabalho é **Architecture Discovery**, não desenvolvimento de funcionalidades. O agente líder deve consolidar os achados, delegar análises especializadas e apresentar uma proposta verificável.
