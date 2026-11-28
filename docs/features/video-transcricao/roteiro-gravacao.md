# Roteiro de gravação para o aceite do editor de vídeo

Serve para medir a transcrição contra um texto conhecido (EP-27.00 e 27.04, cenário CP-10) e para testar cortes e
legendas (EP-27.07). Duração esperada: cerca de 1 minuto e meio.

## Como gravar

- Celular em pé (1080x1920), uma pessoa, ambiente sem música e sem televisão.
- Fale no seu ritmo normal. Se errar uma frase, siga em frente: não grave de novo.
- O que está entre colchetes é ação, **não leia**.
- Se mudar alguma palavra sem querer, anote. O texto de referência precisa bater com o que foi dito.

## Roteiro

[comece a gravar e espere 3 segundos em silêncio]

Oi! Neste vídeo eu vou mostrar como o Harness edita uma gravação sozinho.

Primeiro, ele transcreve o áudio no meu próprio computador, sem enviar nada para a nuvem.

[pausa de 3 segundos]

Depois, ele corta as pausas longas, como essa que eu acabei de fazer, e coloca a legenda palavra por palavra.

Eu posso escolher entre três estilos de legenda: amarelo, caixa e faixa.

[pausa de 2 segundos]

Agora algumas palavras mais difíceis: Claude Code, Codex, OpenCode, Gemini e Jira.

Também uso termos como backlog, sprint, commit, merge, branch, pull request e deploy.

[sem falar, bata palmas duas vezes ou digite no teclado por 3 segundos]

Alguns números: o vídeo tem noventa segundos, são trinta quadros por segundo e a tela mede mil e oitenta por mil novecentos e vinte.

A data de hoje é vinte e oito de novembro de dois mil e vinte e seis.

[pausa de 4 segundos]

No final, uma conferência automática verifica a duração, o volume, a imagem parada e a posição da legenda.

Nada é publicado sem a minha aprovação. Se estiver tudo certo, eu aprovo o arquivo.

Obrigado por assistir, e até o próximo vídeo.

[espere 3 segundos em silêncio e pare de gravar]

## O que cada trecho testa

| Trecho | Teste |
|---|---|
| Silêncio no começo e no fim | Corte das pontas |
| Pausas de 2, 3 e 4 segundos | Corte por pausa |
| Palmas ou teclado sem fala | Trecho com som não pode ser cortado |
| Nomes e termos em inglês | Erros de transcrição em vocabulário do domínio |
| Números e data | Como o motor escreve números |

## Depois de gravar

Salve o arquivo em `projects/<projeto>/video/aceite/bruto/aceite.mp4` e me avise. Eu transcrevo com os modelos
`base` e `small`, comparo as palavras com o texto acima e informo a taxa de erro de cada um.
