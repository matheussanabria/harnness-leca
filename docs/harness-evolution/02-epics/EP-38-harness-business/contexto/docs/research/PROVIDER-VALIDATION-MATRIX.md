# Provider Validation Matrix

Preencher com pesquisa atual e evidência oficial. Não tratar os nomes abaixo como escolha aprovada.

| Categoria | Candidato | Cobertura BR | Geospatial | Custo | Persistência/retention | Uso SaaS | Status |
|---|---|---|---|---|---|---|---|
| Places | Google Places | A validar | A validar | A validar | Revisar termos por campo | Revisar | Pesquisa |
| Places | Foursquare | A validar | A validar | A validar | A validar | A validar | Pesquisa |
| Places | HERE | A validar | A validar | A validar | A validar | A validar | Pesquisa |
| Places | TomTom | A validar | A validar | A validar | A validar | A validar | Pesquisa |
| Dados abertos | OpenStreetMap | A validar | Sim, conforme stack | Infra/serviços | ODbL | Revisar obrigações | Pesquisa |
| Cadastro BR | Receita Federal CNPJ | Nacional, validar atualização | Não é POI | Infra/processamento | Dados abertos, validar regras | A validar | Pesquisa |
| Cadastro BR | CNPJ.ws | A validar | Não é POI | A validar | Contrato/termos | A validar | Pesquisa |
| Web audit | PageSpeed Insights | URLs públicas | Não | Quotas/preço atuais | Resultados e termos | A validar | Pesquisa |
| Web audit | Lighthouse | URLs acessíveis | Não | Infra própria | Resultados próprios | Sim, sujeito a site e política | Pesquisa |

## Teste comparativo sugerido

Selecionar amostra estratificada de municípios e categorias: capital, região metropolitana, cidade média e interior; redes/franquias, pequenos negócios e estabelecimentos independentes.

Medir:
- cobertura observada;
- precisão de nome/endereço/categoria;
- duplicidade;
- dados de contato disponíveis;
- atualidade;
- latência;
- custo por resultado útil;
- restrições de armazenamento e uso.

Registrar data, parâmetros, versão da API e tamanho da amostra.
