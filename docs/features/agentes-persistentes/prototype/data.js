// Demo data. "Frontend Engineer" mirrors the real DAI manifest; the others show a migration with gaps.
const AGENTS = [
  { id:"frontend-engineer", name:"Frontend Engineer", origin:"DAI", scope:"Global", color:"#3b82f6", version:"2.0.0", status:"active",
    description:"Implementa telas e componentes fiéis ao design, com estados de carregamento, erro e vazio.",
    purpose:"Garantir que a experiência projetada chegue ao usuário clara, rápida e acessível.",
    responsibilities:"fidelidade ao design\nintegração de APIs com todos os estados\nacessibilidade e responsividade", capabilities:"implementar componentes e rotas\nauditar acessibilidade\nescrever testes de UI",
    not:"desenho de UX → ux-ui-designer\ncontratos de backend → backend-engineer", triggers:"estado dev do feature-delivery\nimplementação de tela", avoid:"desenhar a experiência → ux-ui-designer", escalate:"componente conflita com o design system",
    collaborators:["ux-ui-designer","backend-engineer","qa-engineer"], domain:["frontend"], env:["development"],
    skills:["feature-implementation","angular18-expert","react19-expert","accessibility-audit","tdd-test-driven"], rules:["accessibility-by-default","typescript-strict","no-invented-api"],
    tools:["read","write","terminal","git"], workflows:["feature-delivery:implement"], outputs:["componentes com testes","relatório de acessibilidade"], quality:"telas com os 4 estados\ntestes de UI passando" },
  { id:"matthew", name:"Matthew", origin:"OpenBot", scope:"Global", color:"#d97757", version:"0.1.0", status:"draft",
    description:"Ajuda a criar outros agentes, define a estrutura e um blueprint.", purpose:"", responsibilities:"", capabilities:"", not:"", triggers:"", avoid:"", escalate:"",
    collaborators:[], domain:[], env:[], skills:[], rules:[], tools:["read","write","terminal"], workflows:[], outputs:[], quality:"" },
  { id:"radar-atualidades", name:"Radar de Atualidades", origin:"OpenBot", scope:"Global", color:"#10b981", version:"0.1.0", status:"draft",
    description:"Monitora notícias e tendências e sugere pautas com fontes.", purpose:"", responsibilities:"", capabilities:"", not:"", triggers:"", avoid:"", escalate:"",
    collaborators:[], domain:[], env:[], skills:[], rules:[], tools:["read","web"], workflows:[], outputs:[], quality:"" },
];
const REQUIRED = { purpose:"Propósito", responsibilities:"Responsabilidades", triggers:"Gatilhos", avoid:"Quando não usar", domain:"Domínio", skills:"Skills" };
const ACTIONS = ["Ler arquivos","Editar arquivos","Rodar comandos","Navegar em sites permitidos","Enviar ou publicar","Pagar","Apagar","Usar segredo ou login","Commit","Deploy"];
const A="Permitir", P="Perguntar", N="Negar";
const PRESETS = { L0:[A,N,N,N,N,N,N,N,N,N], L1:[A,P,P,P,P,N,P,N,P,P], L2:[A,A,P,A,P,N,P,P,P,P], L3:[A,A,A,A,P,N,P,P,P,P], L4:[A,A,A,A,P,P,P,P,P,P] };
const NODES = { "Entradas":["Gatilho","Prompt","Recurso"], "Etapas":["LLM","Agente","Imagem","Vídeo","Áudio","Ferramenta MCP","Navegador"], "Fluxo":["Condição","Aprovação","Esperar","Saída"] };
