# Criação de vídeo do zero com motion: resumo para revisão externa

## Objetivo
Permitir que uma pessoa peça um vídeo curto (até 60 s, vertical 1080x1920, estilo reels com legenda animada) a um agente de IA, aprove o roteiro e receba um MP4 com animação profissional, voz e efeitos, sem editor de vídeo e sem serviço pago.

## Como a solução foi pensada
Um pipeline em etapas, cada uma com um contrato pequeno e testável:

1. O agente propõe o roteiro. A pessoa aprova na conversa.
2. O roteiro vira um documento de cenas (JSON: cenas de 1 a 10 s, fundo, até 6 blocos animados por cena, total até 60 s).
3. Um compilador transforma o documento em uma tela HTML animada e uma linha do tempo.
4. Um exportador renderiza a tela em Chrome sem interface e grava o MP4.
5. A voz é gerada localmente, transcrita para achar o instante de cada palavra, e a legenda é sincronizada com ela.

## O que foi implementado
- Contrato `video-scenes@1`: validação de cenas, blocos e limites.
- 5 blocos animados: legenda cinética (palavra a palavra), número de passo, chip, prompt digitado e chamada para comentar.
- Compilador do documento para tela e linha do tempo, com perfil de estilo (preset editorial).
- 3 ferramentas do agente: propor, gravar e ajustar o roteiro.
- Primeiro vídeo de ponta a ponta (8 cenas, 35 s, mudo), exportado em MP4 e verificado por teste automático.
- Voz local, alinhamento de palavras e ajuste da duração das cenas à fala, com cache.
- Falta: misturar voz e efeitos no MP4 (próxima etapa), painel de cenas na interface e perfil de estilo por referências.

## Por que assim e não de outra forma
| Decisão | Alternativa descartada | Motivo |
|---|---|---|
| Documento de cenas em JSON, compilado para tela | Pedir ao modelo o HTML ou vídeo direto | Contrato validável, edição por cena, limites garantidos, resultado reproduzível |
| Aprovação só pela resposta da pessoa, ligada ao hash do roteiro | Ferramenta "aprovar" para o agente | O agente não consegue se auto-aprovar nem aprovar um roteiro diferente do mostrado |
| Cortes secos entre cenas | Transições suaves | Simples e previsível no primeiro lote; transições ficam para uma história própria |
| Exportar com Chrome sem interface e WebCodecs | ffmpeg | Sem dependência extra; ffmpeg só entra se a mistura de áudio falhar |
| Voz sintética local (Windows, pt-BR) | Serviço de voz externo | Sem custo, sem chave, nada sai da máquina. Troca de motor possível pela interface de voz |
| Tempo por palavra pela transcrição local (Whisper) | Eventos de palavra da própria voz | Os eventos da voz vieram incompletos e fora de ordem nos testes |
| Efeitos sintetizados por código | Banco de sons de terceiros | Sem problema de licença |
| Aprovação do roteiro obrigatória antes de gerar cenas | Gerar direto | Evita gastar voz e render num roteiro que a pessoa não quer |

## Resultados
- Fluxo completo funcionando: pedido, roteiro, aprovação, cenas, tela, MP4. Primeiro MP4 com cerca de 520 KB.
- Teste automático do vídeo confere texto, posição e quadros da exportação. Ele achou um bug real (faixa de 8 px de margem), já corrigido.
- Testes novos em 10 arquivos, cobrindo contrato, blocos, compilador, ferramentas, exportação e sincronia.
- Sincronia: primeira palavra a 9 ms do início real da fala. O fim da fala é medido no áudio, porque a transcrição marcava 120 ms antes e a cena cortaria a voz.
- Duração: com a voz real, o primeiro vídeo cai de 35 s para 18,4 s, porque as legendas são curtas.

## Pontos fracos conhecidos (onde a sugestão ajuda mais)
1. Precisão por palavra dentro da fala: a transcrição varia de -170 a +200 ms contra a energia do áudio. Ainda não há marcação manual para medir.
2. Naturalidade da voz local não foi avaliada por quem ouve. Voz externa ou gravada pode ser melhor.
3. A voz só funciona em Windows.
4. A geração de voz e transcrição é lenta: 86 s para 8 cenas.
5. Texto parece pequeno em 1080x1920; falta escala de texto.
6. A reprodução em tela dentro do Atelier ainda não foi verificada por pessoa.
7. Não há música de fundo.

## Perguntas para o revisor
- O contrato de cenas e os 5 blocos bastam para o estilo de referência, ou falta algum bloco essencial?
- Voz local, gravada ou serviço externo: qual caminho recomenda?
- Há risco no modelo de aprovação (hash do roteiro mais resposta da pessoa)?
- Vale trocar o Whisper por outro método de alinhamento?
