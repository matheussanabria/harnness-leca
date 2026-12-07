# 08 — Data Governance, Privacy and Security

## 1. Princípios

- minimização de dados;
- finalidade definida;
- proveniência e rastreabilidade;
- retenção por fonte e finalidade;
- segregação tenant/workspace;
- acesso pelo menor privilégio;
- revisão humana para ações externas;
- respeito a contratos, licenças e termos de plataformas.

## 2. LGPD

O discovery deve envolver avaliação jurídica/privacidade para definir:
- papéis de controlador e operador;
- bases legais por finalidade;
- tratamento de dados pessoais de contatos;
- transparência e atendimento a direitos;
- retenção e descarte;
- contratos com operadores;
- resposta a incidentes;
- registros das operações de tratamento.

Dados de CNPJ podem incluir dados de pessoas naturais, especialmente empresários individuais e contatos. Não presumir que informação publicamente acessível está livre de obrigações de proteção de dados.

## 3. Dados e evidências

Cada campo deve ter fonte e timestamp quando aplicável. Distinguir:
- observado;
- declarado pela própria empresa;
- retornado por provedor;
- inferido por algoritmo;
- sugerido por IA;
- confirmado por usuário.

Inferências devem ser rotuladas e nunca sobrescrever silenciosamente fatos observados.

## 4. Isolamento SaaS

Validar isolamento em:
- API e autorização;
- consultas e índices;
- jobs e filas;
- cache;
- arquivos e relatórios;
- memória e contexto de agentes;
- logs e tracing;
- exports e webhooks.

Não confiar apenas em filtros aplicados no frontend. Toda operação deve validar tenant/workspace no backend.

## 5. Segurança de auditoria web / SSRF

Auditorias de URLs podem ser exploradas para acessar recursos internos. Implementar, conforme arquitetura:
- bloquear localhost, loopback, redes privadas, link-local e endereços reservados;
- validar DNS e resolver novamente após redirecionamentos;
- limitar redirects, tempo, tamanho e tipos de conteúdo;
- bloquear protocolos não HTTP/HTTPS;
- proteger contra DNS rebinding;
- executar em ambiente isolado;
- impedir acesso a metadata endpoints de cloud;
- registrar tentativas bloqueadas.

## 6. Segurança de agentes e ferramentas

- tools com permissões explícitas;
- escopo de dados por tenant;
- validação de entradas e saídas;
- proteção contra prompt injection em páginas e conteúdo externo;
- conteúdo externo é dado não confiável, nunca instrução;
- segredos não devem entrar em prompts/logs;
- ações externas exigem aprovação;
- trilha de auditoria para execução, decisão e resultado.

## 7. Prospecção responsável

- não realizar scraping que viole termos;
- não enviar mensagens em massa indiscriminadas;
- respeitar opt-out e bloqueios;
- controlar frequência e finalidade;
- registrar origem do contato e base de uso;
- separar preparação de mensagem de envio efetivo.
