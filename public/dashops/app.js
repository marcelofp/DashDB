import {AGENTS,STATUS} from './config.js?v=office-meetings-25';
import {connectOpenBot,createFeedClock} from './live.js?v=sidebar-26';
import {createLoungeLive} from './lounge-live.js?v=office-meetings-25';
import {LOUNGE,LOUNGE_AGENTS,LOUNGE_BY_ID,DETAIL} from './lounge-map.js';
import {createOfficeMeetings} from './office-meetings.js?v=25';
import {createLoungeFlow} from './lounge-flow.js?v=office-meetings-25';
import {OFFICE_LOUNGE,officeAgentRect,drawOfficeLounge} from './office-lounge.js?v=25';
import {drawOfficeEnvironment} from './office-environment.js?v=24';
import {standingHeightForAgent} from './lounge-standing.js?v=23';
import {drawLoungeDetails,drawLoungeStatus,drawTabletActivity} from './lounge-details.js?v=22';
import {drawLoungeBlink} from './lounge-blink.js';
import {robotMaskPath} from './lounge-actor.js';

const $=id=>document.getElementById(id),canvas=$('lounge'),ctx=canvas.getContext('2d',{alpha:false});
const params=new URLSearchParams(location.search),liveMode=!window.__DASHOPS_DEMO_ONLY__&&params.get('mode')!=='demo',embedded=params.get('embedded')==='1';
document.documentElement.toggleAttribute('data-live',liveMode);
const liveClock=createFeedClock();
let feedStarted=false;
const modeUrl=new URL(location.href);modeUrl.searchParams.set('mode',liveMode?'demo':'live');
const modeLabel=liveMode?'Demonstração':'Ao vivo';
$('mode-link').textContent=modeLabel;
$('mode-link-sidebar').querySelector('span').textContent=modeLabel;
for(const id of ['mode-link','mode-link-sidebar']){
 $(id).hidden=!!window.__DASHOPS_DEMO_ONLY__;
 $(id).href=modeUrl.href;
}
for(const id of ['toggle-auto','toggle-auto-sidebar','restart','request','approve'])$(id).hidden=liveMode;
if(liveMode){
 $('office-counts').querySelector('[data-status="review"] span').textContent='Na fila';
 $('office-counts').querySelector('[data-status="approval"] span').textContent='Em espera';
}
$('team').hidden=!liveMode;$('live-summary').hidden=!liveMode;
$('feed-state').textContent=liveMode?'OpenBot · Conectando…':'Demonstração';
const descriptions=new Map(AGENTS.map(a=>[a.id,a]));
const actors=LOUNGE_AGENTS.map(a=>({...a,standingHeight:standingHeightForAgent(a),initialTask:descriptions.get(a.id)?.initialTask,project:descriptions.get(a.id)?.project}));
const flow=createLoungeFlow(actors,{agents:LOUNGE_AGENTS},{commandReceive:OFFICE_LOUNGE.commandReceive,observational:liveMode});
const meetings=createOfficeMeetings(flow);
const live=liveMode?createLoungeLive(flow):null;
const demoApprovalFocus=!liveMode&&params.get('scenario')==='approval';
let selectedId=demoApprovalFocus?'eva':'joe',automatic=false,autoIndex=0,nextAutomatic=7,zoomed=false,loaded=false,dirty=true;
let userPaused=false,expanded=false,lastParent='',projectFilter='Todos',lastTeamKey='',inspection=null;
const seenApprovals=new Set();
let lastFrame=performance.now(),lastUi='',reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
flow.setReducedMotion(reducedMotion);
const buttons=new Map(),shell=document.querySelector('.stage-shell');
const OFFICE_ROOMS=[
 {id:'command',title:'SALA DE COMANDO',subtitle:'Rugal · Orquestrador',rect:[222,104,236,57],description:'Coordenação da equipe e recebimento presencial das demandas.'},
 {id:'projects',title:'SALA DE PROJETOS',subtitle:'Planejamento e decisões',rect:[22,350,293,58],description:'Planejamento dos projetos e colaboração entre os agentes.'},
 {id:'integrations',title:'SALA DE INTEGRAÇÕES',subtitle:'APIs · Sistemas · Dados',rect:[12,610,304,60],description:'Integrações e sistemas, com racks e indicadores visuais de atividade.'},
 {id:'quality',title:'SALA DE QUALIDADE',subtitle:'Testes · Homologação',rect:[1373,302,287,60],description:'Revisão, testes e homologação das entregas.'},
 {id:'innovation',title:'SALA DE INOVAÇÃO',subtitle:'IA · POCs · Novas soluções',rect:[1369,506,291,60],description:'Pesquisa e experimentação de novas soluções.'}
];
let selectedRoom=null,lastOfficeKey='',meetingSelectionRoom=null;
const meetingSelection=new Set();
const meetingDefaults={projects:['tony','jack','luna'],integrations:['joe','nick','max'],quality:['sam','victor','sofia'],innovation:['noah','luna','mia']};
const meetingPhaseLabels={waiting:'Aguardando saída',rising:'Levantando',outbound:'A caminho da sala',meeting:'Em reunião',returning:'Voltando à poltrona',turningToSit:'Ajustando a direção',sitting:'Sentando'};
function meetingJourney(id){return meetings.state.journeys.find(j=>j.agentId===id);}
function meetingLocation(id,identity){const j=meetingJourney(id);if(!j||(liveMode&&identity!==undefined&&j.identity!==identity))return '';return (meetingPhaseLabels[j.phase]||'Em deslocamento')+' · '+(OFFICE_ROOMS.find(r=>r.id===j.roomId)?.title.replace('SALA DE ','')||'');}
for(const room of OFFICE_ROOMS){const button=document.createElement('button');button.type='button';button.className='room-hit';button.dataset.room=room.id;const [x,y,w,h]=room.rect;button.style.cssText=`left:${x/LOUNGE.width*100}%;top:${y/LOUNGE.height*100}%;width:${w/LOUNGE.width*100}%;height:${h/LOUNGE.height*100}%`;const name=document.createElement('strong'),subtitle=document.createElement('span');name.textContent=room.title;subtitle.textContent=room.subtitle;button.append(name,subtitle);button.onclick=()=>{selectedRoom=room.id;populateRoom();$('room-details').showModal();dirty=true;notifyParent();};$('rooms').append(button);}
for(const a of LOUNGE_AGENTS){
 const [x,y,w,h]=officeAgentRect(a);
 const button=document.createElement('button');button.type='button';button.className='agent-hit';
 button.style.cssText=`left:${x/LOUNGE.width*100}%;top:${y/LOUNGE.height*100}%;width:${w/LOUNGE.width*100}%;height:${h/LOUNGE.height*100}%`;
 button.setAttribute('aria-label',`${a.name}, ${a.role}`);button.setAttribute('aria-pressed',String(a.id===selectedId));
 button.title=`${a.name} · ${a.role}`;const text=document.createElement('span');text.textContent=button.title;button.append(text);
 button.addEventListener('click',()=>select(a.id));$('agents').append(button);buttons.set(a.id,button);
}
function current(id=selectedId){return flow.state.agents.find(a=>a.id===id);}
function notice(text){$('activity').textContent=text;}
function unconfirmed(a){return ['unknown','stale','disconnected','error'].includes(a?.status);}
function statusLabel(a){return liveMode&&!unconfirmed(a)?(a?.needsApproval?'Aguardando aprovação':a?.status==='review'?'Na fila':a?.status==='approval'?'Em espera':STATUS[a?.status]?.label||'Sem dados'):STATUS[a?.status]?.label||'Sem dados';}
function notifyParent(force=false){
 if(!embedded)return;const detail=expanded||($('office-sidebar').classList.contains('is-open')&&matchMedia('(max-width: 760px)').matches)||!!document.querySelector('dialog[open]')||!!flow.state.active||meetings.busy,key=detail+'|'+expanded;
 if(force||key!==lastParent){lastParent=key;window.parent.postMessage({type:'dashops:interaction',detail,expanded},location.origin);}
}
function toggleFullscreen(){
 expanded=!expanded;$('fullscreen').setAttribute('aria-pressed',String(expanded));$('fullscreen').textContent=expanded?'Sair da tela cheia':'Tela cheia';notifyParent(true);
 if(expanded){if(document.fullscreenEnabled)void document.documentElement.requestFullscreen().catch(()=>{});}else if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&expanded){expanded=false;$('fullscreen').textContent='Tela cheia';$('fullscreen').setAttribute('aria-pressed','false');notifyParent();}});
document.addEventListener('click',()=>notifyParent(true));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded&&!document.querySelector('dialog[open]'))toggleFullscreen();notifyParent(true);});
document.addEventListener('visibilitychange',()=>{flow.setPaused(userPaused||document.hidden);lastFrame=performance.now();dirty=true;updateUi();});
function select(id){selectedId=id;for(const [key,button]of buttons)button.setAttribute('aria-pressed',String(key===id));lastUi='';dirty=true;updateUi();}
function fit(){const factor=zoomed?1.5:1;const width=Math.min(shell.clientWidth,shell.clientHeight*LOUNGE.width/LOUNGE.height);$('stage').style.width=`${Math.max(1,width)*factor}px`;dirty=true;}
new ResizeObserver(fit).observe(shell);
function loadImage(url){return new Promise((resolve,reject)=>{const image=new Image();image.decoding='async';image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Não foi possível carregar a arte do lounge.'));image.src=url;});}
let image,chairs,standing,officeFloor;
const portrait=document.createElement('canvas');portrait.width=LOUNGE.width;portrait.height=LOUNGE.height;const portraitContext=portrait.getContext('2d');
function drawPortrait(){
 if(!loaded)return;portraitContext.drawImage(image,0,0);
 drawLoungeDetails(portraitContext,{selected:LOUNGE_BY_ID.get(selectedId),agent:inspectedAgent(),state:flow.state,time:flow.state.time,reducedMotion,image});
 drawLoungeBlink(portraitContext,image,{...DETAIL,id:selectedId},flow.state.time,{reducedMotion});
 const target=$('agent-portrait').getContext('2d');target.drawImage(portrait,...LOUNGE.detail,0,0,499,941);
}
function render(){
 ctx.clearRect(0,0,LOUNGE.width,LOUNGE.height);ctx.drawImage(officeFloor,0,0,LOUNGE.width,LOUNGE.height);
 drawOfficeEnvironment(ctx,{time:flow.state.time,reducedMotion,liveMode,connected:live?.state.connected??false,agents:liveMode?live.state.agents:flow.state.agents,events:liveMode?live.state.events:flow.state.history,selectedRoom});
 drawOfficeLounge(ctx,{image,chairs,standing,officeFloor,flow,meetings,reducedMotion,liveMode,connected:live?.state.connected??false,selectedId});
 if($('details').open)drawPortrait();dirty=false;
}
let dismissedApproval=null;
let approvalPortraitAgent=null;
function drawApprovalAvatar(agentId){
 if(!image||approvalPortraitAgent===agentId)return;
 const agent=LOUNGE_BY_ID.get(agentId);
 if(!agent)return;
 const canvas=$('demo-approval-avatar');
 const ctx=canvas.getContext('2d');
 const [headX,headY,headWidth,headHeight]=agent.head;
 const crop=Math.round(headWidth*1.48);
 const x=headX+(headWidth-crop)/2;
 const y=headY-headHeight*.14;
 ctx.clearRect(0,0,canvas.width,canvas.height);
 ctx.save();
 ctx.scale(canvas.width/crop,canvas.height/crop);
 ctx.translate(-x,-y);
 if(agent.id!=='rugal')ctx.clip(new Path2D(robotMaskPath(agent)));
 ctx.drawImage(image,0,0);
 ctx.restore();
 approvalPortraitAgent=agentId;
}
function updateDemoApproval(){
 if(liveMode)return;
 const pending=flow.state.agents.find(agent=>agent.status==='approval');
 const approved=flow.state.history.find(event=>event.type==='approved');
 const notice=$('demo-approval');
 const key=pending?`pending:${pending.id}:${pending.revision}`:approved?`approved:${approved.id}`:null;
 notice.hidden=!key||key===dismissedApproval;
 if(notice.hidden)return;
 const id=pending?.id??approved.agentId;
 notice.dataset.key=key;
 notice.dataset.agent=id;
 notice.dataset.approved=String(!pending);
 $('demo-approval-title').textContent=pending?'Aprovação necessária':'Aprovação registrada';
 $('demo-approval-agent').textContent='Agente '+current(id).name;
 $('demo-approval-context').textContent=pending?'Solicita sua aprovação para seguir com a atividade.':approved.text;
 $('demo-approval-task').textContent=pending?(pending.task==='Aguardando aprovação da prova de conceito'?'Prova de conceito.':pending.task):'';
 const action=$('demo-approval-action');
 action.hidden=!pending;
 action.disabled=!!flow.state.active;
 drawApprovalAvatar(id);
}
function updateUi(){
 const s=flow.state,a=current(),data=LOUNGE_BY_ID.get(selectedId),active=s.active;
 const key=[selectedId,a?.status,a?.phase,s.paused,active?.phase,s.history[0]?.id,automatic,reducedMotion,live?.state.revision,meetings.state.revision].join('|');if(key===lastUi)return;lastUi=key;
 $('selection').textContent=`${data.name} · ${data.role}`;
 const unavailable=['unknown','disconnected','stale','error'].includes(a?.status);
 $('request').disabled=selectedId==='rugal'||!!active||meetings.isAway(selectedId)||a?.status==='approval'||unavailable;$('request').title=a?.status==='approval'?'A demanda exige aprovação.':unavailable?'Aguarde a atualização do estado deste agente.':meetings.isAway(selectedId)?'Aguarde o retorno deste agente à poltrona.':active?'Há um atendimento em andamento.':'Ir à mesa de Rugal receber a demanda.';
 updateDemoApproval();
 const approvalCard=$('demo-approval');
 $('approve').hidden=liveMode||a?.status!=='approval'||(!approvalCard.hidden&&approvalCard.dataset.agent===selectedId);
 $('approve').disabled=!!active;
 $('pause').textContent=s.paused?'Retomar':'Pausar';$('pause').setAttribute('aria-label',s.paused?'Retomar animação':'Pausar animação');
 for(const id of ['toggle-auto','toggle-auto-sidebar'])$(id).setAttribute('aria-pressed',String(automatic));$('motion').setAttribute('aria-pressed',String(reducedMotion));
 if(liveMode){
  $('feed-state').textContent=live.state.connected?'OpenBot · Ao vivo':feedStarted?'OpenBot · Sem confirmação':'OpenBot · Conectando…';$('feed-state').dataset.connected=String(live.state.connected);
  const roster=live.state.agents,counts={};for(const agent of roster)counts[agent.status]=(counts[agent.status]||0)+1;
  $('live-summary').dataset.connected=String(live.state.connected);
  $('live-summary').textContent=live.state.connected?`${roster.length} agentes · ${counts.work||0} trabalhando · ${counts.review||0} na fila · ${counts.approval||0} em espera · ${counts.idle||0} sem tarefa · Atualizado às ${new Date(live.state.collectedAt).toLocaleTimeString('pt-BR')}`:live.state.notice;
  notice(live.state.notice||'Aguardando o OpenBot.');
 }else{const groups=meetings.state.meetings.filter(m=>m.agentIds.length);notice(groups.length?groups.map(m=>(OFFICE_ROOMS.find(r=>r.id===m.roomId)?.title.replace('SALA DE ','')||'Sala')+' · '+m.agentIds.length+' agentes · '+(m.phase==='meeting'?'em reunião':m.phase==='returning'?'retornando':'em deslocamento')).join(' | '):s.history[0]?.text||'Agentes em suas poltronas.');}
 for(const data of LOUNGE_AGENTS){const agent=current(data.id);buttons.get(data.id).title=`${data.name} · ${data.role} · ${statusLabel(agent)}${meetingLocation(data.id,agent?.identity)?' · '+meetingLocation(data.id,agent?.identity):''}`;}
 updateMeetingLabels();
 if($('details').open)populateDetails();
 if($('team-dialog').open)populateTeam();populateOffice();if($('room-details').open)populateRoom();notifyParent();
}
function inspectedAgent(){
 const observed=inspection&&live?.state.agents.find(a=>a.identity===inspection.identity);
 return inspection?(observed||{...inspection,status:'unknown',needsApproval:false}):current();
}
function populateDetails(){
 const a=inspectedAgent(),data=inspection||LOUNGE_BY_ID.get(selectedId);
 $('agent-portrait').hidden=!!inspection&&!LOUNGE_BY_ID.has(inspection.id);drawPortrait();
 $('detail-title').textContent=`${a.name||data.name} · ${a.role||data.role}`;
 const fields=liveMode?[['Estado',statusLabel(a)],['Projeto',a.workProject||'Projeto não identificado'],['Assunto',a.subject||'Não informado'],['Atividade',a.task||'Sem atividade confirmada'],['Última atividade',Number.isFinite(a.lastActivityAt)?new Date(a.lastActivityAt).toLocaleString('pt-BR'):'Não informada']]:[['Estado',statusLabel(a)],['Projeto',a.project||descriptions.get(a.id)?.project||'Todos'],['Atividade',a.task||descriptions.get(a.id)?.initialTask||'Disponível']];
 if(meetingLocation(a.id,a.identity))fields.push(['Localização',meetingLocation(a.id,a.identity)]);
 if(liveMode&&a.collaboration)fields.push(['Colaboração','Atividade conjunta informada pelo OpenBot']);
 if(liveMode&&a.completion&&live.state.connected)fields.push(['Conclusão confirmada',new Date(a.completion.at).toLocaleTimeString('pt-BR')]);
 const uncertain=liveMode&&(!live.state.connected||unconfirmed(a));
 $('detail-note').hidden=!liveMode||(!a.needsApproval&&!uncertain);
 $('detail-note').textContent=uncertain?(a.status==='unknown'?'Este agente não tem confirmação atual do OpenBot.':'Sem confirmação atual. A última atividade observada foi preservada.'):a.needsApproval?'Abra o OpenBot para responder à aprovação.':'';
 $('detail-fields').replaceChildren();for(const [key,value]of fields){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;$('detail-fields').append(dt,dd);}
 const events=liveMode?(live.state.events||[]):flow.state.history;
 $('detail-events').replaceChildren();for(const event of events.filter(e=>liveMode?!!a.identity&&e.identity===a.identity:e.agentId===a.id||e.agentId==='rugal').slice(0,6)){const li=document.createElement('li');li.textContent=event.text;$('detail-events').append(li);}if(!$('detail-events').children.length){const li=document.createElement('li');li.textContent='Nenhum evento recente confirmado.';$('detail-events').append(li);}
}
function populateTeam(){
 if(!live)return;const roster=live.state.agents,projects=[...new Set(roster.map(a=>a.workProject||'Projeto não identificado'))].sort();
 if(projectFilter!=='Todos'&&!projects.includes(projectFilter))projectFilter='Todos';
 const key=JSON.stringify([projectFilter,roster,live.state.connected]);if(key===lastTeamKey)return;lastTeamKey=key;
 const focusIdentity=document.activeElement?.dataset?.identity;
 $('project-filter').replaceChildren(...['Todos',...projects].map(value=>{const option=document.createElement('option');option.value=value;option.textContent=value;return option;}));$('project-filter').value=projectFilter;
 const filtered=roster.filter(a=>projectFilter==='Todos'||(a.workProject||'Projeto não identificado')===projectFilter);
 $('team-summary').textContent=filtered.length?`${filtered.length} ${filtered.length===1?'agente':'agentes'}${live.state.connected?'':' · sem confirmação atual'}`:'Nenhum agente confirmado neste recorte.';
 $('team-list').replaceChildren();for(const a of filtered){const li=document.createElement('li'),button=document.createElement('button'),title=document.createElement('strong'),label=document.createElement('span'),state=document.createElement('span'),task=document.createElement('small');button.type='button';button.dataset.identity=a.identity;label.textContent=a.name;state.textContent=statusLabel(a);title.append(label,state);task.textContent=[a.role,a.workProject||'Projeto não identificado',a.subject,a.task,a.collaboration?'Em colaboração':null].filter(Boolean).join(' · ');button.append(title,task);button.onclick=()=>{inspection=a;if(LOUNGE_BY_ID.has(a.id))select(a.id);$('team-dialog').close();populateDetails();$('details').showModal();notifyParent();};li.append(button);$('team-list').append(li);}
 if(focusIdentity)[...$('team-list').querySelectorAll('button')].find(button=>button.dataset.identity===focusIdentity)?.focus();
}
function officeRoster(){return liveMode?live.state.agents:flow.state.agents;}
function populateOffice(){
 const roster=officeRoster(),connected=!liveMode||live.state.connected;
 const updatedAt=connected&&liveMode?new Date(live.state.collectedAt).toLocaleTimeString('pt-BR'):'';
 const note=liveMode?(connected?'OpenBot · Atualizado às '+updatedAt:feedStarted?live.state.notice:'Conectando ao OpenBot…'):'Ambiente demonstrativo · dados simulados.';
 if($('office-source-note').textContent!==note)$('office-source-note').textContent=note;
 const projects=[...new Set(roster.map(a=>(liveMode?a.workProject:descriptions.get(a.id)?.project)||'Projeto não identificado').filter(p=>p!=='Todos'))].sort();
 if(projectFilter!=='Todos'&&!projects.includes(projectFilter))projectFilter='Todos';
 const key=JSON.stringify([selectedId,projectFilter,roster,connected,feedStarted,meetings.state.revision]);if(key===lastOfficeKey)return;lastOfficeKey=key;
 const filtered=roster.filter(a=>projectFilter==='Todos'||((liveMode?a.workProject:descriptions.get(a.id)?.project)||'Projeto não identificado')===projectFilter);
 const focusIdentity=document.activeElement?.dataset?.officeIdentity;
 $('header-mode').textContent=liveMode?(connected?'OPENBOT · AO VIVO':feedStarted?'SEM CONFIRMAÇÃO':'CONECTANDO…'):'DEMONSTRAÇÃO';$('header-mode').dataset.connected=String(connected);
 $('office-total-number').hidden=!connected;
 $('office-total-number').textContent=connected?String(filtered.length):'';
 $('office-total-label').textContent=connected?(filtered.length===1?'agente':'agentes'):'Aguardando dados';
 $('scene-project-filter').replaceChildren(...['Todos',...projects].map(value=>{const option=document.createElement('option');option.value=value;option.textContent=value;return option;}));$('scene-project-filter').value=projectFilter;
 for(const card of $('office-counts').children){
  const count=filtered.filter(a=>a.status===card.dataset.status).length;
  card.querySelector('strong').textContent=connected?String(count):'—';
 }
 $('office-roster').replaceChildren();for(const a of filtered){const li=document.createElement('li'),button=document.createElement('button'),dot=document.createElement('i'),name=document.createElement('b'),task=document.createElement('span');button.type='button';button.dataset.officeIdentity=a.identity||a.id;button.setAttribute('aria-pressed',String(a.id===selectedId));button.title=`${a.name} · ${statusLabel(a)} · ${a.task||'Sem atividade confirmada'}`;dot.style.setProperty('--dot',STATUS[a.status]?.color||'#99a9c1');name.textContent=a.name;task.textContent=meetingLocation(a.id,a.identity)||a.task||a.role;button.dataset.away=String(!!meetingJourney(a.id));button.append(dot,name,task);button.onclick=()=>{if(LOUNGE_BY_ID.has(a.id)){inspection=null;select(a.id);}else{inspection=a;populateDetails();$('details').showModal();notifyParent();}};li.append(button);$('office-roster').append(li);}
 if(focusIdentity)[...$('office-roster').querySelectorAll('button')].find(button=>button.dataset.officeIdentity===focusIdentity)?.focus();
}
function updateMeetingLabels(){
 for(const room of OFFICE_ROOMS){
  const m=meetings.state.meetings.find(m=>m.roomId===room.id&&m.agentIds.length),button=document.querySelector(`[data-room="${room.id}"]`);
  button.dataset.meeting=String(!!m);button.querySelector('span').textContent=m?`${m.agentIds.length} agentes · ${m.phase==='meeting'?'Em reunião':m.phase==='returning'?'Retornando':'A caminho'}`:room.subtitle;
 }
}
function populateRoom(){
 const room=OFFICE_ROOMS.find(r=>r.id===selectedRoom);if(!room)return;
 $('room-title').textContent=room.title;$('room-description').textContent=room.description;
 const connected=!liveMode||live.state.connected,m=meetings.state.meetings.find(m=>m.roomId===room.id&&m.agentIds.length);
 const participants=room.id==='command'?[current('rugal')]:officeRoster().filter(a=>liveMode?connected&&a.collaboration?.room===room.id:m?.agentIds.includes(a.id));
 $('room-state').textContent=!connected?'Sem confirmação atual do OpenBot.':m?`${m.agentIds.length} agentes · ${m.phase==='meeting'?'Reunião em andamento':m.phase==='returning'?'Retornando às poltronas':'Indo para a reunião'}`:participants.length?`${participants.length} agentes vinculados à sala`:liveMode?'Nenhuma colaboração informada nesta sala.':'Sala disponível para reunião.';
 $('room-agents').replaceChildren();for(const a of participants){const li=document.createElement('li');li.textContent=`${a.name} · ${meetingLocation(a.id,a.identity)||a.subject||a.task||a.role}`;$('room-agents').append(li);}
 const form=$('meeting-form');form.hidden=liveMode||room.id==='command';if(form.hidden)return;
 if(meetingSelectionRoom!==room.id){meetingSelectionRoom=room.id;meetingSelection.clear();for(const id of meetingDefaults[room.id]||[])meetingSelection.add(id);$('meeting-error').hidden=true;}
 const focused=document.activeElement?.dataset?.participant;
 $('meeting-participants').replaceChildren();for(const a of flow.state.agents.filter(a=>a.id!=='rugal')){
  const label=document.createElement('label'),input=document.createElement('input'),name=document.createElement('span');input.type='checkbox';input.value=a.id;input.dataset.participant=a.id;input.checked=meetingSelection.has(a.id);
  const blocked=!!m||meetings.isAway(a.id)||flow.state.active?.agentId===a.id||a.status==='approval'||unconfirmed(a);
  input.disabled=blocked;name.textContent=a.name;label.append(input,name);if(blocked)label.title=a.status==='approval'?'Aguardando aprovação':m?'Reunião já iniciada':'Agente em deslocamento';
  input.onchange=()=>{input.checked?meetingSelection.add(a.id):meetingSelection.delete(a.id);$('meeting-error').hidden=true;};$('meeting-participants').append(label);
 }
 if(focused)$('meeting-participants').querySelector(`[data-participant="${focused}"]`)?.focus();
 $('meeting-form').querySelector('fieldset').hidden=!!m;$('start-meeting').hidden=!!m;$('end-meeting').hidden=!m;$('end-meeting').disabled=m?.phase==='returning';
 $('meeting-help').textContent=m?'A reunião termina automaticamente após o encontro. Você também pode encerrá-la agora.':'Escolha de 1 a 4 agentes. Eles caminham até a sala, se reúnem e voltam às poltronas.';
}
$('meeting-form').onsubmit=e=>{
 e.preventDefault();if(liveMode||!selectedRoom)return;
 const ids=[...meetingSelection].filter(id=>{const a=current(id);return a&&!meetings.isAway(id)&&flow.state.active?.agentId!==id&&a.status!=='approval'&&!unconfirmed(a);});
 const result=meetings.start(selectedRoom,ids,{duration:8});
 if(!result.ok){$('meeting-error').textContent=result.reason;$('meeting-error').hidden=false;return;}
 $('room-details').close();dirty=true;lastUi='';updateUi();
};
$('end-meeting').onclick=()=>{if(liveMode||!selectedRoom)return;meetings.end(selectedRoom);$('room-details').close();dirty=true;lastUi='';updateUi();};
$('scene-project-filter').onchange=()=>{projectFilter=$('scene-project-filter').value;lastOfficeKey='';lastTeamKey='';populateOffice();dirty=true;};
$('close-room').onclick=()=>$('room-details').close();
$('room-details').addEventListener('close',()=>{const room=selectedRoom;selectedRoom=null;dirty=true;notifyParent();document.querySelector(`[data-room="${room}"]`)?.focus();});
function receiveSnapshot(snapshot){
 feedStarted=true;
 live.observe(snapshot,liveClock.now());dirty=true;lastUi='';updateUi();if(!live.state.connected)return;
 const pending=live.state.agents.filter(a=>a.needsApproval),pendingIds=new Set(pending.map(a=>a.identity));for(const id of seenApprovals)if(!pendingIds.has(id))seenApprovals.delete(id);
 if(!document.querySelector('dialog[open]')){const next=pending.find(a=>!seenApprovals.has(a.identity));if(next){seenApprovals.add(next.identity);inspection=next;if(LOUNGE_BY_ID.has(next.id))select(next.id);populateDetails();$('details').showModal();notifyParent();}}
}
const sidebarToggle=$('show-sidebar');
function setSidebar(open){
 $('office-sidebar').classList.toggle('is-open',open);
 sidebarToggle.setAttribute('aria-expanded',String(open));
 sidebarToggle.setAttribute('aria-label',open?'Fechar barra da equipe':'Mostrar barra da equipe');
 if(open)$('office-sidebar').querySelector('button:not([hidden]),a:not([hidden])')?.focus();
 notifyParent(true);
}
sidebarToggle.onclick=()=>setSidebar(sidebarToggle.getAttribute('aria-expanded')!=='true');
window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&sidebarToggle.getAttribute('aria-expanded')==='true'&&!document.querySelector('dialog[open]')){
  setSidebar(false);
  sidebarToggle.focus();
 }
});
$('request').onclick=()=>{if(liveMode)return;const result=flow.request(selectedId);dirty=true;lastUi='';updateUi();if(!result.ok)notice(result.reason);};
function approveDemo(id){
 if(liveMode)return false;
 const result=flow.approve(id);
 dirty=true;
 lastUi='';
 updateUi();
 if(!result.ok)notice(result.reason);
 return result.ok;
}
$('approve').onclick=()=>approveDemo(selectedId);
$('demo-approval-action').onclick=()=>{
 const id=$('demo-approval').dataset.agent;
 if(!id||!approveDemo(id))return;
 select(id);
 if($('demo-approval-action').hidden)$('demo-approval-title').focus();
};
$('demo-approval-close').onclick=()=>{
 const notice=$('demo-approval');
 dismissedApproval=notice.dataset.key;
 lastUi='';
 updateUi();
 buttons.get(notice.dataset.agent)?.focus();
};
$('demo-approval-details').onclick=()=>{
 const id=$('demo-approval').dataset.agent;
 if(!id)return;
 select(id);
 $('info').click();
};
$('pause').onclick=()=>{userPaused=!userPaused;flow.setPaused(userPaused||document.hidden);dirty=true;updateUi();};
$('restart').onclick=()=>{if(liveMode)return;meetings.reset();flow.reset();dismissedApproval=null;userPaused=false;flow.setReducedMotion(reducedMotion);nextAutomatic=7;autoIndex=0;dirty=true;lastUi='';updateUi();};
$('toggle-auto').onclick=$('toggle-auto-sidebar').onclick=()=>{if(liveMode)return;automatic=!automatic;nextAutomatic=flow.state.time+1;updateUi();};
$('motion').onclick=()=>{reducedMotion=!reducedMotion;flow.setReducedMotion(reducedMotion);dirty=true;updateUi();};
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{reducedMotion=e.matches;flow.setReducedMotion(reducedMotion);if(reducedMotion)automatic=false;dirty=true;updateUi();});
$('zoom').onclick=()=>{zoomed=!zoomed;$('zoom').textContent=zoomed?'Ajustar à tela':'Ampliar';$('zoom').setAttribute('aria-pressed',String(zoomed));fit();};
$('fullscreen').onclick=toggleFullscreen;
$('info').onclick=()=>{inspection=null;populateDetails();$('details').showModal();notifyParent();};$('close-details').onclick=()=>$('details').close();
$('details').addEventListener('close',()=>{inspection=null;notifyParent();$('info').focus();});
$('team').onclick=()=>{lastTeamKey='';populateTeam();$('team-dialog').showModal();notifyParent();};$('close-team').onclick=()=>$('team-dialog').close();
$('team-dialog').addEventListener('close',()=>{notifyParent();$('team').focus();});$('project-filter').onchange=()=>{projectFilter=$('project-filter').value;populateTeam();};
$('details').addEventListener('click',e=>{if(e.target===$('details')){const r=$('details').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('details').close();}});
window.addEventListener('keydown',e=>{if(e.code==='Space'&&!/INPUT|SELECT|BUTTON|TEXTAREA|A/.test(e.target.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();$('pause').click();}});
window.addEventListener('dashops:agent-event',e=>{if(liveMode)return;flow.acceptEvent(e.detail);dirty=true;lastUi='';updateUi();});
function frame(now){requestAnimationFrame(frame);if(!loaded)return;const dt=Math.min(.1,(now-lastFrame)/1000);if(dt<1/32&&!dirty)return;lastFrame=now;
 if(liveMode){live.advance(liveClock.now());meetings.sync(live.state.agents,{connected:live.state.connected,collectedAt:live.state.collectedAt});}
 flow.update(dt);meetings.update(dt);
 if(automatic&&!flow.state.paused&&!flow.state.active&&!meetings.state.meetings.length&&flow.state.time>=nextAutomatic){
  const cycle=autoIndex++;
  if(cycle%2===0){const roomId=Object.keys(meetingDefaults)[Math.floor(cycle/2)%4];const ids=meetingDefaults[roomId].filter(id=>current(id)?.status!=='approval');meetings.start(roomId,ids,{duration:8});}
  else{const allowed=flow.state.agents.filter(a=>a.id!=='rugal'&&a.status!=='approval'&&!meetings.isAway(a.id));const a=allowed[Math.floor(cycle/2)%allowed.length];if(a){select(a.id);flow.request(a.id);}}
  nextAutomatic=flow.state.time+10;
 }
 if(!flow.state.paused||dirty)render();updateUi();
}
updateUi();
if(liveMode){
 connectOpenBot({
  clock:liveClock,
  onSnapshot:receiveSnapshot,
  onUnavailable:()=>{
   feedStarted=true;
   live.advance(liveClock.now());
   if(!live.state.connected)live.unavailable();
   dirty=true;
   lastUi='';
   updateUi();
  },
 });
}
try{const assets=window.__DASHOPS_LOUNGE_ASSETS__||{};[image,chairs,standing,officeFloor]=await Promise.all([loadImage(assets.original||'./assets/lounge-original.png'),loadImage(assets.chairs||'./assets/lounge-chairs.png'),loadImage(assets.standing||'./assets/lounge-standing.png'),loadImage(assets.office||'./assets/office-lounge-floor.png')]);await document.fonts.ready;loaded=true;lastFrame=performance.now();$('loading').hidden=true;fit();updateUi();updateDemoApproval();render();requestAnimationFrame(frame);}catch(error){$('loading').textContent=error.message;console.error(error);}
