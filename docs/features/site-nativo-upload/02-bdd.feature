# language: pt
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/site-native-import.test.js.
Funcionalidade: Converter a pasta de um site estatico em prototipo nativo

  @auto
  Cenario: CP-16 Caminhos da pasta sao validados
    Dado arquivos enviados com caminhos relativos
    Quando o servidor monta a pasta temporaria
    Entao caminhos com .., ocultos ou fora da pasta sao recusados e o servidor estatico nunca serve fora dela

  @auto
  Cenario: CP-17 Imagens e fontes do site viram data URI
    Dado um CSS com url para arquivos da pasta e url externa
    Quando as referencias sao resolvidas
    Entao as locais viram data URI, as externas ficam e o que falta gera aviso

  @auto
  Cenario: CP-18 Pasta enviada e convertida a partir de copia temporaria
    Dado uma pasta com index.html, css e um tipo nao suportado
    Quando a conversao roda
    Entao o tipo nao suportado e ignorado com aviso e a copia temporaria e removida

  @auto
  Cenario: CP-19 Pasta sem index.html na raiz e recusada
    Dado uma pasta cujo index.html esta numa subpasta
    Quando a conversao roda
    Entao falha com 415 e nada e gravado

  @auto
  Cenario: CP-20 Site com rotas por hash vira uma tela por rota
    Dado um site com duas rotas alcancaveis pelo menu
    Quando a conversao real roda no navegador
    Entao o prototipo tem as telas inicio, um e dois, o menu navega com goto e nao ha script

  @manual
  Cenario: CP-21 Botao de pasta no catalogo do Atelier
    Dado o catalogo de Prototipos do Atelier
    Quando o usuario escolhe a pasta do site
    Entao aparece o aviso de conversao e o prototipo criado e aberto
