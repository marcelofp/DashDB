// Simulation coordinates are pixels of the supplied 1672 × 941 lounge.
// This module owns time and task state only; the renderer keeps the authored art.
const EPS=1e-8;
const VALID_STATUS=new Set(['work','review','approval','idle','unknown','stale','disconnected','error']);
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const point=p=>[p[0],p[1]];
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const lerp=(a,b,t)=>a+(b-a)*t;
const clone=value=>JSON.parse(JSON.stringify(value));
const activePhases=new Set(['rising','outbound','receiving','returning','turningToSit','sitting']);
export const LOUNGE_STRIDE_RATIO=.30;
export const LOUNGE_TURN_SPEED=Math.PI*4;
const wrapAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const angleDistance=(from,to)=>wrapAngle(to-from);
function turnTowards(from,to,dt){
 const delta=angleDistance(from,to),limit=LOUNGE_TURN_SPEED*Math.max(0,dt);
 return Math.abs(delta)<=limit?wrapAngle(to):wrapAngle(from+Math.sign(delta)*limit);
}
const DEMO_APPROVAL_TASK='Aguardando aprovação da prova de conceito';
// A shared depth plane avoids shrinking the first row by 14% over only 17px.
// Divide by the source seat's depth so every cutout starts at its native scale.
const floorDepth=y=>lerp(.86,1,clamp((y-279)/(903-279)));
const relativeDepth=(y,homeY)=>floorDepth(y)/floorDepth(homeY);

function clean(points){return points.reduce((out,p)=>{
 if(!out.length||distance(out.at(-1),p)>EPS)out.push(point(p));return out;
},[]);}
function rounded(points,radius=8){
 const p=clean(points),out=[point(p[0])];
 for(let i=1;i<p.length-1;i++){
  const a=p[i-1],b=p[i],c=p[i+1],ab=distance(a,b),bc=distance(b,c);
  const r=Math.min(radius,ab*.22,bc*.22);
  const enter=[b[0]+(a[0]-b[0])*r/ab,b[1]+(a[1]-b[1])*r/ab];
  const leave=[b[0]+(c[0]-b[0])*r/bc,b[1]+(c[1]-b[1])*r/bc];
  out.push(enter);
  for(let j=1;j<=6;j++){const t=j/6,u=1-t;out.push([u*u*enter[0]+2*u*t*b[0]+t*t*leave[0],u*u*enter[1]+2*u*t*b[1]+t*t*leave[1]]);}
 }
 out.push(point(p.at(-1)));return clean(out);
}
function measured(points){
 const path=clean(points),lengths=[0];
 for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+distance(path[i-1],path[i]));
 return {path,lengths,length:lengths.at(-1)};
}
function sample(route,travel){
 const d=clamp(travel,0,route.length);let i=1;
 while(i<route.path.length-1&&route.lengths[i]<d)i++;
 const a=route.path[i-1],b=route.path[i],length=route.lengths[i]-route.lengths[i-1];
 const t=length?(d-route.lengths[i-1])/length:0;
 return {x:lerp(a[0],b[0],t),y:lerp(a[1],b[1],t),directionX:(b[0]-a[0])/(length||1),directionY:(b[1]-a[1])/(length||1)};
}
function mapRecords(map){
 if(map instanceof Map)return [...map.values()];
 if(Array.isArray(map))return map;
 if(Array.isArray(map?.agents))return map.agents;
 return Object.values(map||{}).filter(value=>value&&typeof value==='object'&&value.id);
}

/** Floor strips pass in front of each row. The left aisle bends around the
 * two planters instead of cutting diagonally through chairs or the command desk.
 */
export function loungeRoute(entry,command=[235,279]){
 const home=entry.feet||entry.neon?.slice(0,2);
 if(!home||!home.every(Number.isFinite))throw Error('Agente sem ponto de apoio no lounge.');
 const y=home[1],row=y<400?0:y<600?1:y<800?2:3;
 const lane=[338,538,738,927][row];
 let waypoints;
 if(row===0)waypoints=[[home[0],lane],[235,338]];
 if(row===1)waypoints=[[home[0],lane],[95,538],[95,414],[135,338],[235,338]];
 if(row===2)waypoints=[[home[0],lane],[160,738],[160,590],[95,535],[95,414],[135,338],[235,338]];
 if(row===3){
  // The bottom margin is too shallow to walk across this row's faces. Leave
  // beside the same armchair, then move behind the row through the plant gap.
  const sideExit=home[0]<500?430:home[0]<800?730:1070;
  waypoints=[[home[0],lane],[sideExit,927],[sideExit,750],[225,750],[160,738],[160,590],[95,535],[95,414],[135,338],[235,338]];
 }
 return rounded([home,...waypoints,command]);
}

/** Speed-integrated trapezoid: zero speed at each end, constant cruise speed
 * between them. Gait is derived from travelled distance, never wall-clock time.
 */
function travelAt(route,elapsed,speed){
 const ramp=Math.min(.65,route.length/speed),duration=route.length/speed+ramp;
 const t=clamp(elapsed,0,duration);let traveled,velocity;
 if(t<ramp){velocity=speed*t/ramp;traveled=.5*speed*t*t/ramp;}
 else if(t>duration-ramp){const remaining=duration-t;velocity=speed*remaining/ramp;traveled=route.length-.5*speed*remaining*remaining/ramp;}
 else{velocity=speed;traveled=speed*(t-ramp/2);}
 return {duration,traveled:clamp(traveled,0,route.length),velocity};
}

/**
 * Public state contains agents, active, history, time, paused and reducedMotion.
 * pose(id) adds the visual position without altering source status or task.
 * Call request(id) for one complete manual trip; this module never auto-repeats.
 */
export function createLoungeFlow(agents,map,options={}){
 const entries=new Map(mapRecords(map).map(entry=>[entry.id,entry]));
 const observational=options.observational===true;
 const speed=Math.max(20,Math.min(120,options.walkSpeed??120));
 const command=point(options.commandReceive||map?.commandReceive||[235,279]);
 const riseDuration=.85,receiveDuration=2.5,turnToSitDuration=.6,sitDuration=.8,workDuration=options.workDuration??7.5,deliveryDuration=2;
 const definitions=agents.map(agent=>{
  const entry=entries.get(agent.id)||agent,feet=entry.feet||entry.neon?.slice(0,2);
  if(!feet||!entry.body)throw Error('Mapa do lounge incompleto: '+agent.id);
  // Same source-space measure used by the cutout actor. At rise=0 its texture
  // must be 1:1 with the seated reference, not scaled by the chair's bounds.
  const sourceHeight=entry.head?feet[1]-entry.head[1]:entry.body[3];
  const bottom=entry.tablet?Math.max(...entry.tablet.map(p=>p[1])):feet[1]-28;
  const riseLift=Math.min(sourceHeight*.067,Math.max(18,feet[1]-bottom)*.28);
  return {id:agent.id,name:agent.name||entry.name,role:agent.role||entry.role,
   status:observational?'unknown':entry.status||agent.status||agent.initialStatus||'work',
   task:observational?'':agent.task||agent.initialTask||(agent.id==='rugal'?'Coordenando a equipe':'Atividade de '+(agent.role||entry.role)),
   demoApproval:agent.id==='eva'&&!agent.task&&agent.initialTask===DEMO_APPROVAL_TASK,
   feet:point(feet),height:Number.isFinite(agent.standingHeight)&&agent.standingHeight>0?agent.standingHeight:sourceHeight+riseLift,entry};
 });
 const state={time:0,paused:false,reducedMotion:false,speed:1,agents:[],active:null,history:[],completed:0,observational};
 let route=null,sequence=0,seenEvents=new Set();
 function event(type,agentId,text){
  const entry={id:++sequence,time:state.time,type,agentId,text};state.history.unshift(entry);state.history.length=Math.min(state.history.length,40);return entry;
 }
 const find=id=>state.agents.find(agent=>agent.id===id);
 const reject=reason=>({ok:false,reason});
 function reset(){
  state.time=0;state.paused=false;state.active=null;state.history=[];state.completed=0;route=null;sequence=0;seenEvents=new Set();
  state.agents=definitions.map(({entry,demoApproval,...definition})=>({...clone(definition),revision:0,sourceVersion:0,phase:'seated',...(observational?{observed:false,identity:null,project:'',needsApproval:false}: {})}));
  event('ready','rugal',observational?'Aguardando os estados do OpenBot.':'Lounge pronto. Selecione um agente para receber uma demanda com Rugal.');return snapshot();
 }
 function setPhase(phase,duration){
  const a=state.active;a.phase=phase;a.elapsed=0;a.phaseProgress=0;a.duration=duration;a.speed=0;
  find(a.agentId).phase=phase;
 }
 function startTravel(phase,points){
  route=measured(points);const a=state.active;a.path=route.path.map(point);a.routeTraveled=0;
  setPhase(phase,travelAt(route,0,speed).duration);
 }
 function request(id,{task,observedHandoff}={}){
  const agent=find(id);if(!agent)return reject('Agente não encontrado.');
  if(observational&&(!agent.observed||!observedHandoff||agent.handoff?.id!==observedHandoff))return reject('O modo ao vivo acompanha as demandas recebidas do OpenBot.');
  if(id==='rugal')return reject('Rugal coordena as demandas na mesa de comando.');
  if(state.active)return reject('Aguarde o agente concluir o encontro com Rugal.');
  if(agent.status==='approval'||(observational&&agent.needsApproval))return reject(observational?'Aprove a pendência no OpenBot antes de enviar outra demanda.':'Aprove a pendência antes de enviar outra demanda.');
  if(['unknown','disconnected','stale','error'].includes(agent.status))return reject('Aguarde a atualização do estado deste agente.');
  const definition=definitions.find(value=>value.id===id),path=loungeRoute(definition.entry,command);
  state.active={agentId:id,phase:'rising',elapsed:0,duration:riseDuration,phaseProgress:0,
   x:agent.feet[0],y:agent.feet[1],height:agent.height,rise:0,moving:false,speed:0,
   traveled:0,gaitPhase:0,directionX:0,directionY:1,facingAngle:0,targetFacingAngle:0,handoffReady:false,path:path.map(point),outbound:path,
   sourceRevision:agent.revision,invalidated:false,assigned:false,
   pendingTask:observational?null:typeof task==='string'&&task.trim()?task.trim():'Nova demanda de '+agent.role+' recebida de Rugal'};
  agent.phase='rising';event('requested',id,agent.name+(observational?' · Recebimento registrado pelo OpenBot.':' vai até Rugal receber a demanda.'));return {ok:true};
 }
 function transition(){
  const a=state.active,agent=find(a.agentId);
  if(a.phase==='rising'){
   if(observational&&a.invalidated)setPhase('turningToSit',turnToSitDuration);
   else startTravel('outbound',a.outbound);
  }
  else if(a.phase==='outbound'){
   a.x=command[0];a.y=command[1];setPhase('receiving',receiveDuration);
   event('arrived',agent.id,agent.name+' está com Rugal na mesa de comando.');
  }else if(a.phase==='receiving'){
   if(!observational&&!a.invalidated&&agent.revision===a.sourceRevision&&agent.status!=='approval'){
    agent.status='work';agent.task=a.pendingTask;agent.revision++;a.sourceRevision=agent.revision;a.assigned=true;
    event('received',agent.id,agent.name+' recebeu a demanda presencialmente.');
   }
   startTravel('returning',a.outbound.slice().reverse());
  }else if(a.phase==='returning'){
   a.x=agent.feet[0];a.y=agent.feet[1];setPhase('turningToSit',turnToSitDuration);
   event('returned',agent.id,agent.name+' voltou à sua poltrona.');
  }else if(a.phase==='turningToSit'){
   // The visitor faces the seat's original frontal direction while still fully
   // upright. Lowering into the cushion starts only after this turn is complete.
   a.facingAngle=0;setPhase('sitting',sitDuration);
  }else if(a.phase==='sitting'){
   if(observational){agent.phase='seated';state.active=null;route=null;return;}
   a.rise=0;setPhase('work',a.invalidated?0:workDuration);
   if(!a.invalidated)event('working',agent.id,agent.name+' iniciou a execução no tablet.');
  }else if(a.phase==='work'){
   if(a.invalidated){agent.phase='seated';state.active=null;route=null;return;}
   setPhase('delivered',deliveryDuration);event('delivered',agent.id,agent.name+' concluiu a execução da demanda.');
  }else if(a.phase==='delivered'){
   agent.phase='seated';state.completed++;state.active=null;route=null;
  }
 }
 function visualPosition(dt=0){
  const a=state.active;if(!a)return;
  const agent=find(a.agentId),p=a.duration?clamp(a.elapsed/a.duration):1;
  a.phaseProgress=p;a.moving=a.phase==='outbound'||a.phase==='returning';
  if(a.phase==='rising')a.rise=smooth(p);
  else if(a.phase==='sitting')a.rise=1-smooth(p);
  else a.rise=activePhases.has(a.phase)?1:0;
  if(a.moving){
   const t=travelAt(route,a.elapsed,speed),d=t.traveled-a.routeTraveled;
   const current=sample(route,t.traveled);Object.assign(a,current);
   a.routeTraveled=t.traveled;a.traveled+=Math.max(0,d);a.speed=t.velocity;
   const h=agent.height*relativeDepth(a.y,agent.feet[1]);
   a.gaitPhase+=Math.max(0,d)/Math.max(20,h*LOUNGE_STRIDE_RATIO);
  }else a.speed=0;
  // 0 points towards the viewer, +π/2 right, π away and -π/2 left.
  // Heading follows the measured route tangent. A turn is limited by elapsed
  // simulation time, so paused/reduced-motion views keep the correct direction.
  a.targetFacingAngle=a.moving?Math.atan2(a.directionX,a.directionY):a.phase==='receiving'?-Math.PI/2:0;
  if(a.phase==='rising'||a.phase==='sitting'||!activePhases.has(a.phase))a.facingAngle=0;
  else a.facingAngle=turnTowards(a.facingAngle,a.targetFacingAngle,dt);
  a.handoffReady=a.phase==='receiving'&&!a.invalidated&&a.elapsed>=.35&&Math.abs(angleDistance(a.facingAngle,-Math.PI/2))<.015;
  const depth=relativeDepth(a.y,agent.feet[1]);
  a.height=agent.height*lerp(1,depth,a.rise);
 }
 function update(dt){
  if(state.paused||!Number.isFinite(dt)||dt<=0)return state;
  let remaining=dt*state.speed,guard=0;
  while(remaining>EPS&&state.active&&guard++<20){
   const a=state.active,step=Math.min(remaining,Math.max(0,a.duration-a.elapsed));
   a.elapsed+=step;state.time+=step;remaining-=step;visualPosition(step);
   if(a.elapsed>=a.duration-EPS){transition();visualPosition();}else break;
  }
  state.time+=remaining;return state;
 }
 function approve(id){
  if(observational)return reject('Responda à aprovação no OpenBot.');
  const agent=find(id);if(!agent||agent.status!=='approval')return reject('Este agente não tem aprovação pendente.');
  if(definitions.find(value=>value.id===id)?.demoApproval&&agent.sourceVersion===0&&agent.task===DEMO_APPROVAL_TASK){
   agent.task='Aprovação concluída; disponível para receber demanda';
  }
  agent.status='work';agent.revision++;event('approved',id,'Pendência de '+agent.name+' aprovada.');return {ok:true};
 }
 function setIdle(id){
  if(observational)return reject('O estado do agente é informado pelo OpenBot.');
  const agent=find(id);if(!agent||id==='rugal')return reject('Selecione um agente do lounge.');
  if(agent.status==='approval')return reject('Resolva a aprovação pendente antes de liberar este agente.');
  if(state.active?.agentId===id)return reject('Aguarde o retorno à poltrona.');
  agent.status='idle';agent.task='Disponível para uma nova demanda';agent.revision++;
  event('idle',id,agent.name+' está disponível.');return {ok:true};
 }
 function acceptEvent(input){
  const agent=find(input?.agentId);if(!agent||!input.id||seenEvents.has(input.id)||!VALID_STATUS.has(input.status))return false;
  const version=Number(input.revision??input.version??agent.sourceVersion+1);
  if(!Number.isFinite(version)||version<=agent.sourceVersion)return false;
  const priorIdentity=agent.identity;
  seenEvents.add(input.id);if(seenEvents.size>2048)seenEvents.delete(seenEvents.values().next().value);
  agent.sourceVersion=version;agent.revision++;agent.status=input.status;
  if(typeof input.task==='string'||typeof input.text==='string')agent.task=input.task??input.text;
  if(observational){
   for(const field of ['name','role','project','subject','workProject','identity'])if(typeof input[field]==='string'||input[field]===null)agent[field]=input[field];
   for(const field of ['observed','needsApproval'])if(typeof input[field]==='boolean')agent[field]=input[field];
   for(const field of ['handoff','collaboration','completion','lastActivityAt'])if(field in input)agent[field]=input[field]==null?null:clone(input[field]);
  }
  if(state.active?.agentId===agent.id){state.active.invalidated=true;state.active.pendingTask=null;state.active.handoffReady=false;}
  if(observational&&state.active?.agentId===agent.id&&(input.observed===false||priorIdentity!==agent.identity)){
   const a=state.active;
   if(a.phase==='outbound'){
    const visited=route.path.filter((_,i)=>route.lengths[i]<a.routeTraveled-EPS);
    const homeward=clean([[a.x,a.y],...visited.reverse(),agent.feet]);
    if(homeward.length>1)startTravel('returning',homeward);
    else setPhase('turningToSit',turnToSitDuration);
   }else if(a.phase==='receiving')startTravel('returning',a.outbound.slice().reverse());
  }
  event('source',agent.id,'Estado de '+agent.name+' atualizado pela fonte.');return true;
 }
 function pose(id){
  const agent=find(id);if(!agent)return null;
  const active=state.active?.agentId===id?state.active:null;
  return {agentId:id,x:agent.feet[0],y:agent.feet[1],height:agent.height,phase:'seated',rise:0,
   moving:false,traveled:0,gaitPhase:0,phaseProgress:0,opacity:1,speed:0,facingAngle:0,targetFacingAngle:0,handoffReady:false,
   ...(active?clone(active):{}),emptySeat:!!active&&activePhases.has(active.phase),
   actorVisible:!!active&&activePhases.has(active.phase),gaitStrength:active&&!state.reducedMotion?clamp(active.speed/speed):0,
   reducedMotion:state.reducedMotion,status:agent.status,task:agent.task};
 }
 function snapshot(){return clone(state);}
 reset();
 return {state,update,request,approve,setIdle,acceptEvent,pose,reset,snapshot,
  setPaused(value){state.paused=!!value;return state.paused;},
  setReducedMotion(value){state.reducedMotion=!!value;return state.reducedMotion;},
  setSpeed(value){if(Number.isFinite(value))state.speed=clamp(value,.1,3);return state.speed;}};
}
