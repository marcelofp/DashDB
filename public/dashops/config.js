export const STATUS = {
  unknown:{label:'Sem dados',color:'#a7b5c9'},
  stale:{label:'Sem confirmação atual',color:'#bbaad1'},
  disconnected:{label:'Desconectado',color:'#a7b5c9'},
  error:{label:'Erro informado',color:'#f29b68'},
  work: {label:'Trabalhando', color:'#2df4a8'},
  review: {label:'Em revisão', color:'#40caff'},
  approval: {label:'Aguardando aprovação', color:'#ffc447'},
  idle: {label:'Sem tarefa', color:'#ff5d71'},
};

export const AGENTS = [
  {id:'rugal',name:'Rugal',role:'Orquestrador',color:'#ae73ff',desk:[-14.5,-11],initialStatus:'work',project:'Todos',initialTask:'Coordenando a equipe'},
  {id:'noah',name:'Noah',role:'Conhecimento',color:'#50dfd4',desk:[-6,-7],initialStatus:'work',project:'Portal',initialTask:'Organizando a base técnica'},
  {id:'joe',name:'Joe',role:'DBA',color:'#50b9ff',desk:[-2,-7],initialStatus:'work',project:'PNF',initialTask:'Analisando consultas do PNF'},
  {id:'max',name:'Max',role:'DevOps',color:'#38dfbd',desk:[2,-7],initialStatus:'work',project:'Portal',initialTask:'Preparando a pipeline de homologação'},
  {id:'nick',name:'Nick',role:'Integrações',color:'#538bff',eyeColor:'#65cfff',badgeColor:'#3edaff',desk:[6,-7],initialStatus:'work',project:'Inspetores',initialTask:'Revisando a integração com a API'},
  {id:'tony',name:'Tony',role:'Arquitetura',color:'#deb868',desk:[-6,-1],initialStatus:'work',project:'Mobilidade',initialTask:'Desenhando os componentes da solução'},
  {id:'jack',name:'Jack',role:'Desenvolvimento',color:'#a3a7ff',badgeColor:'#27ddff',desk:[-2,-1],initialStatus:'work',project:'Portal',initialTask:'Ajustando a jornada do Portal'},
  {id:'luna',name:'Luna',role:'UX/UI',color:'#8a72ff',eyeColor:'#ffd16a',badgeColor:'#ffd34f',desk:[2,-1],initialStatus:'work',project:'Portal',initialTask:'Refinando a navegação do Portal'},
  {id:'sam',name:'Sam',role:'QA',color:'#6bbaff',desk:[6,-1],initialStatus:'review',project:'Mobilidade',initialTask:'Revisando os testes de homologação'},
  {id:'victor',name:'Victor',role:'Segurança',color:'#6ad6de',desk:[-6,5],initialStatus:'review',project:'Portal',initialTask:'Revisando as regras de acesso'},
  {id:'emma',name:'Emma',role:'Contratações',color:'#b6a0e8',desk:[-2,5],initialStatus:'work',project:'Administrativo',initialTask:'Conferindo os requisitos da contratação'},
  {id:'sofia',name:'Sofia',role:'Auditoria',color:'#b16cff',eyeColor:'#d3a1ff',badgeColor:'#ffc85d',desk:[2,5],initialStatus:'review',project:'Administrativo',initialTask:'Revisando evidências contratuais'},
  {id:'ben',name:'Ben',role:'Financeiro',color:'#80dfa4',desk:[6,5],initialStatus:'work',project:'Administrativo',initialTask:'Conferindo lançamentos financeiros'},
  {id:'oliver',name:'Oliver',role:'Executivo',color:'#38d7d6',badgeColor:'#44efb6',desk:[-4,11],initialStatus:'idle',project:'Todos',initialTask:'Disponível para uma nova demanda'},
  {id:'eva',name:'Eva',role:'Inovação',color:'#ffd35d',desk:[0,11],initialStatus:'approval',project:'PNF',initialTask:'Aguardando aprovação da prova de conceito'},
  {id:'mia',name:'Mia',role:'Documentação',color:'#b09bec',desk:[4,11],initialStatus:'work',project:'Inspetores',initialTask:'Documentando a publicação da API'},
];

export const ROOMS = [
  {id:'command',name:'Sala de Comando',subtitle:'Rugal · Orquestrador',center:[-14.5,-10],bounds:[-19,-10,-14,-5],side:'left',door:[-10,-7],color:'#a575ff'},
  {id:'projects',name:'Sala de Projetos',subtitle:'Planejamento e decisões',center:[-14.5,1],bounds:[-19,-10,-3,5],side:'left',door:[-10,3],color:'#44bfff'},
  {id:'integrations',name:'Sala de Integrações',subtitle:'APIs · Sistemas · Dados',center:[-14.5,11],bounds:[-19,-10,7,16],side:'left',door:[-10,13.5],color:'#2de3ef'},
  {id:'quality',name:'Sala de Qualidade',subtitle:'Testes e homologação',center:[14.5,-9],bounds:[10,19,-14,-4],side:'right',door:[10,-6],color:'#51d4ff'},
  {id:'innovation',name:'Sala de Inovação',subtitle:'Pesquisa e novas soluções',center:[14.5,3],bounds:[10,19,-2,8],side:'right',door:[10,6],color:'#43ffa3'},
];

export const PROJECTS=['Todos','Portal','PNF','Mobilidade','Inspetores','Administrativo'];
export const HOME_OFFSET=1.25;
export const OFFICE={width:40,depth:34,back:-15,front:17};
