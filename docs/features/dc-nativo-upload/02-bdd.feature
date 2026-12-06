# language: pt
# Historia: US-1796583086089-72530 (Botao para anexar .dc.html e converter em prototipo nativo)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Converter um .dc.html anexado em prototipo nativo

  @auto
  Cenario: CP-11 Arquivo DC anexado vira prototipo nativo
    Dado um .dc.html valido enviado ao projeto
    Quando a conversao roda
    Entao o arquivo e salvo em design/prototypes, a copia de inspecao e criada e o nativo e gerado com id novo

  @auto
  Cenario: CP-12 Arquivo que nao e DC e recusado
    Dado um HTML comum sem a estrutura DC
    Quando a conversao roda
    Entao falha com mensagem clara e nada e gravado

  @auto
  Cenario: CP-13 Nome repetido gera id novo sem sobrescrever
    Dado um protototipo nativo ja existente com o mesmo nome
    Quando o mesmo arquivo e convertido de novo
    Entao o novo nativo recebe sufixo numerico e o anterior fica intacto

  @auto
  Cenario: CP-14 Botao e rota estao ligados
    Dado o painel Artefatos de design
    Quando ele e montado
    Entao existe o botao de converter com seletor .dc.html e a rota POST exige a permissao de escrita

  @manual
  Cenario: CP-15 Converter pelo painel
    Dado o painel Artefatos de design aberto
    Quando a pessoa clica em Converter DC em nativo e escolhe um .dc.html
    Entao o status mostra o protototipo criado, as telas e o que nao foi convertido
