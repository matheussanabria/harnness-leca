---
id: EP-32
titulo: "Accounting Intelligence: primeiro produto sobre o Browser Runtime"
prioridade: P2
status: backlog
depende: [EP-31, EP-17]
tags: [harness-evolution, epico, contabilidade, fiscal, adaptadores, backlog]
---

# EP-32: Accounting Intelligence

[Voltar ao indice](../../00-index.md) | Infraestrutura: [EP-31 Browser Runtime](../EP-31-browser-runtime/README.md)

Status: **backlog**. So a historia de levantamento (32.00) pode comecar antes do MVP do EP-31. As demais dependem dela e do EP-31.

## Objetivo
Apoiar a operacao de uma profissional da contabilidade que atende varios estados: emissao de notas, abertura e baixa de empresas, calculos fiscais e acompanhamento de protocolos e prazos. A IA prepara, organiza e confere; a profissional aprova e responde tecnicamente; nada e transmitido sem aprovacao.

## Por que levantamento antes de codigo
O documento de origem reconhece que os portais, softwares e procedimentos ainda nao foram levantados. Tres fatos do dominio mudam a arquitetura e precisam ser medidos antes:
1. **Certificado digital.** e-CAC, emissores de NF-e e varias prefeituras pedem certificado A1 (arquivo) ou A3 (token/cartao). A3 so funciona na maquina com o token: obriga o worker local (31.10).
2. **CAPTCHA e gov.br.** Muitos portais tem CAPTCHA ou login gov.br com verificacao em duas etapas. Pela regra do documento, isso para a automacao e pede a pessoa. Se o processo-alvo e dominado por CAPTCHA, a automacao rende pouco.
3. **API oficial existe para parte do trabalho.** NF-e/NFC-e tem webservices SEFAZ; a NFS-e esta migrando para o padrao nacional (emissor e API do ADN); a REDESIM tem integracoes por estado. A ordem de preferencia do documento (API oficial antes de navegador) so e aplicavel depois de saber qual municipio e estado.

## Historias propostas
| Id | Historia | Depende |
|---|---|---|
| 32.00 | Levantamento operacional com a contadora: lista de clientes por UF/municipio, portais e softwares usados, frequencia e tempo de cada tarefa, tipo de certificado, onde ha CAPTCHA, o que ja tem API | - |
| 32.01 | Nucleo de clientes e empresas (CNPJ, IE, IM, regime, CNAE, socios, enderecos) com isolamento por cliente | 32.00, 17.06 |
| 32.02 | Contrato `adapter@1` (sistemas, operacoes, autenticacao, dados exigidos, consulta x submissao, precisa de aprovacao) e catalogo de portais | 32.00, 31.05 |
| 32.03 | Primeiro workflow, **so leitura**, escolhido no 32.00 pela matriz frequencia x tempo x risco x API disponivel | 32.01, 32.02, MVP do EP-31 |
| 32.04 | Documentos e comprovantes por empresa, ligados as evidencias do EP-31 | 32.01, 31.04 |

Candidatos tipicos para o 32.03 (a confirmar no levantamento): consulta de situacao cadastral e certidoes negativas, download de XML/PDF de notas emitidas, acompanhamento de protocolo de abertura na Junta. Todos sao consultas, sem transmissao.

## Fora do MVP (backlog, sem historias)
- Fiscal & Invoicing: emissao e cancelamento de NFS-e, NF-e, NFC-e (tratadas como coisas distintas).
- Company Formation: viabilidade, REDESIM, Junta, inscricoes estaduais e municipais, por jurisdicao.
- Tax Intelligence: motor de calculo deterministico, regras com fonte, vigencia, jurisdicao e versao; a IA explica e classifica, nunca cria regra nem valor.
- Company Closure: baixa do CNPJ separada do encerramento das demais obrigacoes.
- Jurisdicoes (ACC-10): adaptadores por estado e municipio, sem supor procedimento nacional unico.

## Seguranca e conformidade (alem do EP-31)
- Dados de terceiros (clientes da contadora): LGPD com base legal, retencao definida e isolamento por cliente antes de qualquer dado real.
- Aprovacao obrigatoria antes de transmissao fiscal, pagamento, cancelamento, exclusao, assinatura e alteracao societaria.
- Responsabilidade tecnica fica com a profissional; o sistema registra quem aprovou o que (EP-17.05).

## Metricas do piloto
Tempo por tarefa antes e depois, taxa de sucesso por adaptador, intervencoes humanas por execucao, retrabalho evitado, custo por execucao (modelo + infraestrutura).
