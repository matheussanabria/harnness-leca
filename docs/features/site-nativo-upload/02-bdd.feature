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

  @auto
  Cenario: CP-22 O site enviado fica guardado no prototipo
    Dado uma pasta de site convertida
    Quando o prototipo nativo e gravado
    Entao a pasta fica em site/ e o proto.json marca metadata.site

  @auto
  Cenario: CP-23 O documento de execucao e seguro
    Dado o site guardado no prototipo
    Quando o iframe pede o documento e os arquivos
    Entao o documento recebe o shim de storage e o nonce, os arquivos permitem CORS e nada fora de site/ e servido

  @auto
  Cenario: CP-24 O site roda no iframe do Atelier com dados em memoria
    Dado um site com modulo ES, localStorage e confirm
    Quando ele roda em um iframe com sandbox allow-scripts
    Entao o modulo carrega, o storage em memoria funciona e o confirm responde sim

  @manual
  Cenario: CP-25 Botao Executar e Editar no Atelier
    Dado um prototipo convertido de site
    Quando o usuario clica em Executar
    Entao o site roda com scripts e dados de exemplo e o botao vira Editar, desligando o inspetor, o canvas e o Iniciar

  @manual
  Cenario: CP-21 Botao de pasta no catalogo do Atelier
    Dado o catalogo de Prototipos do Atelier
    Quando o usuario escolhe a pasta do site
    Entao aparece o aviso de conversao e o prototipo criado e aberto

  @auto
  Cenario: CP-26 O servidor aceita Origin null so para os arquivos do site guardado
    Dado um iframe sandbox com origem opaca que carrega modulos do site
    Quando a requisicao chega com Origin null
    Entao so o GET em .../site/... passa; POST, outras rotas e hosts estranhos continuam recusados
