# language: pt
# Historia: EP-22.07 (Criar projeto pela interface)
Funcionalidade: Criar projeto pela interface

  @auto
  Cenario: CP-01 Criar pela aba Projetos
    Dado a aba Projetos aberta
    Quando crio o projeto "Loja Nova"
    Entao o projeto "loja-nova" aparece na lista com a estrutura completa de pastas

  @auto
  Cenario: CP-02 Criar a partir de uma busca sem resultado
    Dado nenhum projeto casa com o termo buscado
    Quando escolho a opcao de criar
    Entao o formulario abre com o termo no nome

  @auto
  Cenario: CP-03 Nome repetido, reservado ou invalido
    Dado um nome que ja existe, e reservado ou nao gera slug
    Quando confirmo
    Entao vejo o erro e nada e gravado
