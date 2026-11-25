# language: pt
# Historia: EP-26.02 (Perfil do negocio e kit de marca)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Perfil do negocio no editor de carrosseis

  @auto
  Cenario: CP-01 Sem perfil, a leitura devolve vazio e o modelo do guia
    Dado um projeto sem context/perfil-negocio.json
    Quando leio o perfil
    Entao recebo profile nulo, rev nulo e o modelo, que passa na validacao

  @auto
  Cenario: CP-02 Criar, ler, recusar criacao repetida e rev antigo
    Dado um projeto
    Quando crio o perfil com baseRev nulo
    Entao a leitura devolve o mesmo perfil e a mesma rev
    E criar de novo ou atualizar com rev antiga responde 409 com a rev atual

  @auto
  Cenario: CP-03 Campos fora do contrato e cores invalidas sao recusados com o caminho do campo
    Dado um perfil com campo desconhecido ou cor "vermelho"
    Quando salvo
    Entao recebo 400 INVALID_PROFILE com o campo, e "[a confirmar]" e aceito em qualquer campo

  @auto
  Cenario: CP-04 Segredos sao recusados, telefone e @perfil nao
    Dado um perfil com uma chave de API ou "senha=" no texto
    Quando salvo
    Entao recebo 400 SECRET_REFUSED, e um WhatsApp e um @perfil sao aceitos

  @auto
  Cenario: CP-05 A paleta da marca garante contraste com cores extremas
    Dado cores de marca como amarelo sobre branco ou preto sobre preto
    Quando a paleta e montada
    Entao texto, texto de apoio e destaque ficam com contraste de 4,5:1 ou mais nos slides claros e escuros
    E fonte desconhecida ou cor "[a confirmar]" cai no padrao com aviso

  @auto
  Cenario: CP-06 Aplicar a marca usa o modelo "marca" e a paleta salva sobrevive a recarga
    Dado um carrossel
    Quando aplico a marca do perfil e recarrego o documento
    Entao o modelo e "marca" com a mesma paleta, e uma paleta forjada e descartada

  @auto
  Cenario: CP-07 O chat recebe um resumo curto do perfil sem campos a confirmar
    Dado um perfil com campos reais e campos "[a confirmar]"
    Quando o editor publica o estado para o chat
    Entao o resumo vem antes do roteiro, tem ate 1200 caracteres e nao traz colchetes nem o numero do WhatsApp

  @auto
  Cenario: CP-08 No navegador, o perfil salvo pinta o carrossel
    Dado um perfil salvo com amarelo sobre quase branco e fonte Oswald
    Quando abro o painel e clico em "Aplicar marca"
    Entao o slide usa o modelo "marca", fonte Oswald e texto com contraste de 4,5:1 ou mais

  @manual
  Cenario: CP-09 Conferencia visual da marca no PNG
    Dado o perfil da Codificadores de Negocios
    Quando aplico a marca e exporto os slides
    Entao a pessoa confere cores, fontes e legibilidade e da o aceite
