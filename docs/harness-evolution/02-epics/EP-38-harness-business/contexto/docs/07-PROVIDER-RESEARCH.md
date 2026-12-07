# 07 — Provider Research

## 1. Objetivo

Comparar provedores e fontes de dados para descoberta geográfica, dados empresariais, presença digital, auditoria e comunicação. Nenhum provedor está aprovado neste documento.

## 2. Categorias de fonte

### Places / POI / busca geográfica
Candidatos para avaliação:
- Google Places API;
- Foursquare Places API;
- HERE Geocoding & Search;
- TomTom Search / POI;
- OpenStreetMap e ecossistema de dados abertos.

### Dados empresariais brasileiros
Candidatos:
- Dados Abertos do CNPJ / Receita Federal;
- CNPJ.ws como serviço complementar a validar;
- outros provedores empresariais com contrato e cobertura documentada.

### Auditoria de websites
- PageSpeed Insights;
- Lighthouse (execução controlada);
- verificações próprias de disponibilidade, TLS, metadados, responsividade e acessibilidade.

### Redes sociais e canais
Avaliar APIs oficiais e permissões de cada plataforma. Não assumir que existe API pública para pesquisar qualquer empresa ou coletar qualquer métrica. Verificar escopo, aprovação de app, limites e uso comercial.

### Comunicação
Avaliar provedores oficiais de e-mail, telefonia e mensageria conforme canal, consentimento, políticas e custos. A integração não deve disparar mensagens automaticamente no primeiro estágio.

## 3. Critérios de comparação

| Critério | Perguntas |
|---|---|
| Cobertura Brasil | Tem boa cobertura em capitais, interior e pequenos negócios? |
| Atualidade | Com que frequência os dados são atualizados? |
| Precisão | Como mede endereço, categoria, telefone e duplicidade? |
| Busca geográfica | Suporta raio, viewport, polígonos ou apenas busca por texto? |
| Paginação/limites | Quantos resultados, quais limites e como paginar? |
| Custo | Preço por request, campo, sessão, volume ou contrato? |
| Licença | O que pode armazenar, exibir, exportar e reutilizar? |
| Retenção | Quais dados precisam ser apagados ou atualizados? |
| Identificadores | Há IDs estáveis para deduplicação? |
| SLA | Disponibilidade, suporte e limites contratuais? |
| Latência | Tempo médio e limites de concorrência? |
| Comercial | Permite uso interno e revenda SaaS? |
| Portabilidade | É possível trocar de provedor sem reescrever domínio? |

## 4. Alertas

- Resultado de Places não é censo exaustivo de empresas.
- Limites de resultados e campos podem mudar; consultar documentação e contrato atuais.
- Não copiar indiscriminadamente conteúdo de Maps/Places para banco próprio.
- OpenStreetMap usa ODbL; avaliar atribuição, compartilhamento pela mesma licença e efeitos de bases derivadas.
- Servidores públicos de Nominatim/Overpass não devem ser tratados como infraestrutura gratuita de produção em alto volume.
- Ausência de perfil em uma busca não significa que o perfil inexiste.
- CNPJ identifica organização/estabelecimento cadastral, não necessariamente marca comercial ou ponto de venda ativo.

## 5. Entregável de pesquisa

Para cada provedor:
- resumo e casos de uso;
- cobertura no Brasil;
- documentação oficial;
- preço e estimativa por volume;
- limites e quotas;
- termos de uso e retenção;
- campos disponíveis;
- teste de amostra e qualidade;
- riscos;
- recomendação: shortlist, piloto ou rejeitado.

Não apresentar preço sem data, moeda, unidade e link da fonte. Marcar o que não foi possível confirmar.
