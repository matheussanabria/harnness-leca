# 12 — Quality and Acceptance

## 1. Qualidade funcional

- filtros e áreas geográficas reproduzíveis;
- estado de scan consistente;
- resultados parciais visíveis;
- duplicidade tratada com evidência;
- oportunidade explicável;
- CRM com histórico confiável.

## 2. Qualidade de dados

- proveniência preservada;
- timestamps e regras de expiração;
- normalização consistente;
- conflitos entre fontes visíveis;
- ausência de dados representada como desconhecida, não como falso;
- correções manuais auditáveis.

## 3. Qualidade técnica

- contratos validados;
- idempotência em jobs e integrações;
- retries com backoff e limites;
- timeouts;
- rate limiting;
- observabilidade;
- isolamento multi-tenant;
- migrations seguras;
- testes unitários, integração e ponta a ponta.

## 4. Segurança

- autorização no backend;
- tenant scope em todas as operações;
- SSRF testado;
- segredos protegidos;
- prompt injection tratado;
- logs sem dados sensíveis desnecessários;
- ações externas protegidas por aprovação.

## 5. Critérios de aceite para um vertical slice

1. Usuário autorizado configura uma área e segmento.
2. Sistema executa scan por fonte aprovada.
3. Execução apresenta estado e resultados parciais/finais.
4. Registros exibem origem e timestamp.
5. Usuário consegue revisar duplicidades.
6. Pelo menos uma evidência digital pode ser analisada com segurança.
7. Oportunidade tem explicação e confiança.
8. Usuário aprova a criação de lead.
9. Lead entra no pipeline e mantém histórico.
10. Testes comprovam isolamento de workspace e falhas de provedor.

## 6. Definição de pronto

Uma história só está pronta quando código, testes, documentação, telemetria, permissões, tratamento de erros e comportamento de falha foram considerados. Não aceitar “funciona no happy path” como critério suficiente.
