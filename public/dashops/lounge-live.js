import {createCompletionTracker,validCompletion} from './completions.js';

// This adapter only reads the bounded OpenBot feed. A walk depicts an observed
// handoff; it never assigns work, approves a request or declares work complete.
const statuses=new Set(['work','review','approval','idle']);
const labels={work:'Trabalhando',review:'Na fila',approval:'Em espera',idle:'Sem tarefa'};
const rooms=new Set(['projects','integrations','quality','innovation']);
const motionId=/^[a-f0-9]{16}$/;
const agentId=/^agent-[\w-]{1,100}$/;
const maxAge=12000,handoffAge=45000,completionAge=30000;
const normalize=name=>name.normalize('NFKC').trim().toLocaleLowerCase('pt-BR');
const text=(value,empty=false)=>typeof value==='string'&&(empty||value.length>0)&&value.length<=160&&!/[\u0000-\u001f\u007f-\u009f]/.test(value);
const optionalText=value=>value==null||text(value,true);
const recent=(at,now,age)=>Number.isSafeInteger(at)&&now-at>=-5000&&now-at<=age;

function validMotion(value,field,at){
 if(value==null)return true;
 if(typeof value!=='object'||!motionId.test(value.id)||Object.keys(value).length!==2)return false;
 if(field==='collaboration')return rooms.has(value.room);
 return Number.isSafeInteger(value.at)&&value.at<=at&&at-value.at<=(field==='handoff'?handoffAge:completionAge);
}

export function validLoungeSnapshot(snapshot,now=Date.now()){
 if(!Number.isFinite(now)||snapshot?.source!=='openbot'||snapshot.status!=='available'||!recent(snapshot.collectedAt,now,maxAge)||!Array.isArray(snapshot.agents)||snapshot.agents.length>200)return false;
 const seen=new Set();
 return snapshot.agents.every(agent=>{
  if(!agent||typeof agent.id!=='string'||!agentId.test(agent.id)||seen.has(agent.id))return false;
  seen.add(agent.id);
  return ['name','role','project'].every(field=>text(agent[field]))&&text(agent.task,true)&&statuses.has(agent.status)&&
   optionalText(agent.subject)&&optionalText(agent.workProject)&&
   (agent.needsApproval===undefined||typeof agent.needsApproval==='boolean')&&
   (agent.lastActivityAt===null||(Number.isSafeInteger(agent.lastActivityAt)&&agent.lastActivityAt>=0&&agent.lastActivityAt<=snapshot.collectedAt+5000))&&
   validMotion(agent.handoff,'handoff',snapshot.collectedAt)&&validMotion(agent.collaboration,'collaboration',snapshot.collectedAt)&&
   validMotion(agent.completion,'completion',snapshot.collectedAt)&&(agent.completion==null||validCompletion(agent.completion,snapshot.collectedAt));
 });
}

function observedRecord(source,id,name=source.name){
 return {id,identity:source.id,name,role:source.role,project:source.project,task:source.task,
  status:source.status,observed:true,lastActivityAt:source.lastActivityAt,
  subject:source.subject??null,workProject:source.workProject??null,needsApproval:source.needsApproval===true,
  handoff:source.handoff?{...source.handoff}:null,collaboration:source.collaboration?{...source.collaboration}:null,
  completion:source.completion?{...source.completion}:null};
}

// Handoff/receipt expiry and activity timestamps do not themselves replace the
// task: repeated polling must not invalidate a visitor already on the way.
const fingerprint=agent=>JSON.stringify([agent.identity,agent.observed,agent.name,agent.role,agent.project,
 agent.status,agent.task,agent.subject,agent.workProject,agent.needsApproval]);

export function createLoungeLive(flow){
 if(flow?.state?.observational!==true)throw Error('O feed ao vivo exige um lounge observacional.');
 const seats=new Map(flow.state.agents.map(agent=>[agent.id,{id:agent.id,name:agent.name,role:agent.role}]));
 const byName=new Map([...seats.values()].map(seat=>[normalize(seat.name),seat]));
 const signatures=new Map(),pending=new Map(),seenHandoffs=new Map();
 const completionTracker=createCompletionTracker();
 let sourceSequence=0,lastAccepted=-Infinity;
 const state={connected:false,collectedAt:null,agents:[],extras:[],notice:'Aguardando OpenBot.',events:[],completions:[],revision:0};

 function sourceUpdate(record){
  const agent=flow.state.agents.find(candidate=>candidate.id===record.id);
  const signature=fingerprint(record);
  if(signatures.get(record.id)!==signature){
   sourceSequence=Math.max(sourceSequence+1,agent.sourceVersion+1);
   flow.acceptEvent({...record,agentId:record.id,id:'openbot-source-'+sourceSequence,revision:sourceSequence,version:sourceSequence});
   signatures.set(record.id,signature);
  }else Object.assign(agent,record);
  return agent;
 }
 function missing(seat){
  return {...seat,identity:null,status:'unknown',task:'',project:'',observed:false,needsApproval:false,
   lastActivityAt:null,subject:null,workProject:null,handoff:null,collaboration:null,completion:null};
 }
 function recordEvent(value){
  state.events.unshift(value);state.events.length=Math.min(state.events.length,40);
 }
 function prune(now){
  for(const [key,at]of seenHandoffs)if(now-at>90000)seenHandoffs.delete(key);
  for(const [seatId,item]of pending){
   const agent=flow.state.agents.find(candidate=>candidate.id===seatId);
   if(!recent(item.at,now,handoffAge)||!agent?.observed||agent.identity!==item.identity||agent.handoff?.id!==item.handoffId)pending.delete(seatId);
  }
  state.completions=state.completions.filter(event=>now-event.at<=completionAge);
 }
 function unavailable(){
  pending.clear();
  if(!state.connected&&state.notice==='OpenBot indisponível · últimos dados sem confirmação.'&&state.agents.every(agent=>!agent.observed))return false;
  state.connected=false;state.notice='OpenBot indisponível · últimos dados sem confirmação.';
  for(const seat of seats.values()){
   const prior=flow.state.agents.find(agent=>agent.id===seat.id);
   sourceUpdate(prior.identity?{...prior,status:'stale',observed:false,handoff:null}:missing(seat));
  }
  state.extras=state.extras.map(agent=>({...agent,status:'stale',observed:false,handoff:null}));
  state.agents=[...flow.state.agents.filter(agent=>agent.identity),...state.extras];
  state.revision++;return true;
 }
 function observe(snapshot,now=Date.now()){
  // Late responses cannot withdraw a newer accepted observation. Freshness of
  // that accepted observation is still enforced independently of arrival order.
  if(Number.isSafeInteger(snapshot?.collectedAt)&&snapshot.collectedAt<=lastAccepted){
   if(state.connected&&!recent(state.collectedAt,now,maxAge))unavailable();
   if(snapshot.collectedAt<lastAccepted||state.connected)return false;
  }
  if(!validLoungeSnapshot(snapshot,now)){unavailable();return false;}
  const first=lastAccepted===-Infinity;
  const previous=new Map(state.agents.map(agent=>[agent.identity,{...agent}]));
  const candidates=snapshot.agents.filter(agent=>agent.project==='CREA-SP');
  const mapped=new Map(),used=new Set();
  // Retain the same occupant if duplicate display names appear in a snapshot.
  // Additional people remain in the roster, never in invented scenic seats.
  for(const seat of seats.values()){
   const options=candidates.filter(agent=>byName.get(normalize(agent.name))?.id===seat.id);
   const prior=flow.state.agents.find(agent=>agent.id===seat.id);
   const source=options.find(agent=>agent.id===prior.identity)||options.slice().sort((a,b)=>a.id.localeCompare(b.id))[0];
   if(source){mapped.set(seat.id,source);used.add(source.id);}
  }
  for(const seat of seats.values())sourceUpdate(mapped.has(seat.id)?observedRecord(mapped.get(seat.id),seat.id,seat.name):missing(seat));
  state.extras=candidates.filter(agent=>!used.has(agent.id)).map(agent=>observedRecord(agent,agent.id));
  state.agents=[...flow.state.agents.filter(agent=>agent.observed),...state.extras];
  state.connected=true;state.collectedAt=snapshot.collectedAt;lastAccepted=snapshot.collectedAt;
  state.notice=state.agents.length?'OpenBot ao vivo · '+state.agents.length+' agentes do CREA-SP.':'OpenBot ao vivo · nenhum agente do CREA-SP neste retrato.';
  prune(now);

  const completed=completionTracker.observe(state.agents,snapshot.collectedAt);
  const completedIds=new Set(completed.map(agent=>agent.identity));
  if(!first){
   for(const agent of state.agents){
    const prior=previous.get(agent.identity);
    if(prior&&prior.status!==agent.status&&!completedIds.has(agent.identity))recordEvent({
     id:agent.identity+'-state-'+snapshot.collectedAt,type:'source',agentId:agent.id,identity:agent.identity,
     at:snapshot.collectedAt,text:agent.name+' · '+labels[agent.status]});
   }
  }
  for(const agent of completed){
   const event={id:agent.identity+'-completion-'+agent.completion.id,type:'completion',agentId:agent.id,identity:agent.identity,
    at:agent.completion.at,name:agent.name,text:agent.name+' · Atividade finalizada'};
   state.completions.unshift(event);recordEvent(event);
  }
  state.completions=state.completions.slice(0,200);
  if(state.completions[0]&&now-state.completions[0].at<=8000)state.notice=state.completions[0].text+' · Confirmado pelo OpenBot.';

  for(const agent of state.agents){
   if(!seats.has(agent.id)||agent.id==='rugal'||!agent.handoff)continue;
   const delivery=agent.handoff,key=agent.identity+':'+delivery.id;
   if(seenHandoffs.has(key)||!recent(delivery.at,now,handoffAge))continue;
   seenHandoffs.set(key,delivery.at);
   if(flow.state.reducedMotion||agent.status==='idle')continue;
   pending.set(agent.id,{seatId:agent.id,identity:agent.identity,handoffId:delivery.id,at:delivery.at});
  }
  if(flow.state.reducedMotion)pending.clear();
  state.revision++;return true;
 }
 function advance(now=Date.now()){
  if(!state.connected)return false;
  if(!recent(state.collectedAt,now,maxAge)){unavailable();return false;}
  prune(now);
  if(flow.state.reducedMotion){pending.clear();return false;}
  if(flow.state.paused||flow.state.active)return false;
  for(const item of [...pending.values()].sort((a,b)=>a.at-b.at||a.handoffId.localeCompare(b.handoffId))){
   const agent=flow.state.agents.find(candidate=>candidate.id===item.seatId);
   if(!agent||!['work','review'].includes(agent.status)||agent.needsApproval)continue;
   const result=flow.request(item.seatId,{observedHandoff:item.handoffId});
   if(result.ok){pending.delete(item.seatId);state.revision++;return true;}
  }
  return false;
 }
 for(const seat of seats.values())signatures.set(seat.id,fingerprint(missing(seat)));
 return {state,observe,unavailable,advance};
}
