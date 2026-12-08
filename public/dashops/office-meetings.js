import {ROOM_ANCHORS,CORRIDORS} from './office-meeting-map.js';
import {LOUNGE_STRIDE_RATIO,LOUNGE_TURN_SPEED} from './lounge-flow.js';

// The compositor keeps the original lounge art in its own coordinate space.
// Only the room calibration and the office aisles use scenic-plate pixels.
const SCALE=.78,ORIGIN=[315,210],SPEED=120,EPS=1e-8;
const point=p=>[p[0],p[1]];
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const lerp=(a,b,t)=>a+(b-a)*t;
const world=p=>[ORIGIN[0]+SCALE*p[0],ORIGIN[1]+SCALE*p[1]];
const source=p=>[(p[0]-ORIGIN[0])/SCALE,(p[1]-ORIGIN[1])/SCALE];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const turn=(from,to,dt)=>from+clamp(wrap(to-from),-LOUNGE_TURN_SPEED*dt,LOUNGE_TURN_SPEED*dt);
const floorDepth=y=>lerp(.86,1,clamp((y-279)/(903-279)));
const returningPhases=new Set(['returning','turningToSit','sitting']);
const confirmedStates=new Set(['work','review','approval']);
const roomIds=['projects','integrations','quality','innovation'];

export const OFFICE_MEETING_ROOMS=Object.freeze(Object.fromEntries(roomIds.map(id=>{
 const room=ROOM_ANCHORS[id];return [id,Object.freeze({
  id,side:room.side,door:source(room.door),entry:source(room.entry),
  standing:room.standing.map(source),focus:source(room.focus),roomScale:.82,
 })];
})));

function clean(points){return points.reduce((out,p)=>{
 if(!out.length||distance(out.at(-1),p)>EPS)out.push(point(p));return out;
},[]);}
function rounded(points,radius=8){
 const p=clean(points);if(p.length<2)return p;
 const out=[point(p[0])];
 for(let i=1;i<p.length-1;i++){
  const a=p[i-1],b=p[i],c=p[i+1],ab=distance(a,b),bc=distance(b,c),r=Math.min(radius,ab*.22,bc*.22);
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
 if(route.path.length===1)return {x:route.path[0][0],y:route.path[0][1],directionX:0,directionY:1};
 const d=clamp(travel,0,route.length);let i=1;
 while(i<route.path.length-1&&route.lengths[i]<d)i++;
 const a=route.path[i-1],b=route.path[i],length=route.lengths[i]-route.lengths[i-1],t=length?(d-route.lengths[i-1])/length:0;
 return {x:lerp(a[0],b[0],t),y:lerp(a[1],b[1],t),directionX:(b[0]-a[0])/(length||1),directionY:(b[1]-a[1])/(length||1)};
}
function travelAt(route,elapsed){
 if(route.length<EPS)return {duration:0,traveled:0,velocity:0};
 const ramp=Math.min(.65,route.length/SPEED),duration=route.length/SPEED+ramp,t=clamp(elapsed,0,duration);
 let traveled,velocity;
 if(t<ramp){velocity=SPEED*t/ramp;traveled=.5*SPEED*t*t/ramp;}
 else if(t>duration-ramp){const remaining=duration-t;velocity=SPEED*remaining/ramp;traveled=route.length-.5*SPEED*remaining*remaining/ramp;}
 else{velocity=SPEED;traveled=SPEED*(t-ramp/2);}
 return {duration,traveled:clamp(traveled,0,route.length),velocity};
}
function aisleAt(aisle,y){
 if(y<=aisle[0][1])return [aisle[0][0],y];
 for(let i=1;i<aisle.length;i++)if(y<=aisle[i][1]){
  const a=aisle[i-1],b=aisle[i],t=(y-a[1])/(b[1]-a[1]);return [lerp(a[0],b[0],t),y];
 }
 return [aisle.at(-1)[0],y];
}

/** Exit in front of the row, use the side aisle, then enter through the door.
 * The last row first exits beside its own chair, like the approved handoff. */
export function officeMeetingRoute(entry,roomId,slot=0){
 const room=OFFICE_MEETING_ROOMS[roomId];
 if(!room||!Number.isInteger(slot)||!room.standing[slot])throw Error('Sala ou vaga de reunião inválida.');
 const home=entry.feet,side=room.side,row=home[1]<400?0:home[1]<600?1:home[1]<800?2:3;
 const lane=[338,538,738,927][row],exitX=side==='right'?1180:[135,95,160,225][row];
 const departure=[point(home),[home[0],lane]];
 if(row===3){
  const gap=home[0]<500?430:home[0]<800?730:1070;
  departure.push([gap,lane],[gap,750],[exitX,750]);
 }else departure.push([exitX,lane]);
 const exit=world(departure.at(-1)),doorWorld=ROOM_ANCHORS[roomId].door,aisle=CORRIDORS[side];
 const start=aisleAt(aisle,exit[1]),finish=aisleAt(aisle,doorWorld[1]);
 let middle=aisle.filter(p=>p[1]>Math.min(start[1],finish[1])&&p[1]<Math.max(start[1],finish[1]));
 if(start[1]>finish[1])middle=middle.slice().reverse();
 const approach=rounded([...departure,...[start,...middle,finish].map(source),room.door]);
 // Keep the door exact: the same path is reversed on return and used to blend
 // the smaller room perspective, so the feet cannot jump when scale changes.
 return clean([...approach,...rounded([room.door,room.entry,room.standing[slot]]).slice(1)]);
}

/** Parallel visual journeys. No status, assignment, approval or completion is
 * written here: live presence follows the accepted roster, demo has a timer. */
export function createOfficeMeetings(flow){
 if(!flow?.state?.agents||typeof flow.pose!=='function')throw Error('Fluxo do lounge obrigatório.');
 const state={revision:0,time:0,meetings:[],journeys:[]};
 const journeys=new Map(),desired=new Map(),demos=new Map();
 let sequence=0,lastCollectedAt=-Infinity;
 const agent=id=>flow.state.agents.find(a=>a.id===id);
 const reject=reason=>({ok:false,reason});
 const valid=id=>id!=='rugal'&&!!agent(id);
 const request=flow.request.bind(flow);
 flow.request=(id,...args)=>desired.has(id)||journeys.has(id)
  ?reject('Aguarde o agente voltar da reunião à sua poltrona.'):request(id,...args);

 function publish(){
  state.revision++;
  state.journeys=[...journeys.values()].map(j=>({agentId:j.agentId,roomId:j.roomId,phase:j.phase,identity:j.identity,slot:j.slot}));
  state.meetings=roomIds.flatMap(roomId=>{
   const waiting=[...desired.values()].filter(d=>d.roomId===roomId),present=[...journeys.values()].filter(j=>j.roomId===roomId);
   const agentIds=[...new Set([...waiting.map(d=>d.agentId),...present.map(j=>j.agentId)])];
   if(!agentIds.length)return [];
   const phase=waiting.length===0?'returning':waiting.every(d=>journeys.get(d.agentId)?.key===d.key&&journeys.get(d.agentId)?.phase==='meeting')?'meeting':'gathering';
   return [{roomId,phase,agentIds,waitingIds:waiting.filter(d=>!journeys.has(d.agentId)).map(d=>d.agentId),mode:demos.has(roomId)?'demo':'live'}];
  });
 }
 function setPhase(j,phase,duration=Infinity){
  j.phase=phase;j.elapsed=0;j.duration=duration;j.phaseProgress=0;j.speed=0;j.moving=false;publish();
 }
 function startTravel(j,phase,path){
  j.route=measured(path);j.routeTraveled=0;
  setPhase(j,phase,travelAt(j.route,0).duration);
 }
 function roomScale(j){
  const influence=smooth((j.outboundDistance-j.doorDistance)/120);
  return lerp(1,OFFICE_MEETING_ROOMS[j.roomId].roomScale,influence);
 }
 function visual(j,dt=0){
  const a=agent(j.agentId),p=Number.isFinite(j.duration)&&j.duration?clamp(j.elapsed/j.duration):0;
  j.phaseProgress=p;j.moving=j.phase==='outbound'||j.phase==='returning';
  j.rise=j.phase==='rising'?smooth(p):j.phase==='sitting'?1-smooth(p):1;
  if(j.moving){
   const t=travelAt(j.route,j.elapsed),delta=Math.max(0,t.traveled-j.routeTraveled);
   Object.assign(j,sample(j.route,t.traveled));j.routeTraveled=t.traveled;j.traveled+=delta;j.speed=t.velocity;
   j.outboundDistance=j.phase==='outbound'?t.traveled:Math.max(0,j.returnStart-t.traveled);
   const height=a.height*floorDepth(j.y)/floorDepth(a.feet[1])*roomScale(j);
   j.gaitPhase+=delta/Math.max(20,height*LOUNGE_STRIDE_RATIO);
  }else j.speed=0;
  const focus=OFFICE_MEETING_ROOMS[j.roomId].focus;
  j.targetFacingAngle=j.moving?Math.atan2(j.directionX,j.directionY):j.phase==='meeting'?Math.atan2(focus[0]-j.x,focus[1]-j.y):0;
  j.facingAngle=j.phase==='rising'||j.phase==='sitting'?0:wrap(turn(j.facingAngle,j.targetFacingAngle,dt));
  j.height=a.height*lerp(1,floorDepth(j.y)/floorDepth(a.feet[1])*roomScale(j),j.rise);
 }
 function complete(j){journeys.delete(j.agentId);publish();}
 function returnHome(j){
  if(returningPhases.has(j.phase))return;
  if(flow.state.reducedMotion&&!flow.state.paused){complete(j);return;}
  if(j.phase==='rising'){
   // Reverse the sit/stand blend at the same height, never pop upright.
   const p=clamp(j.elapsed/j.duration);setPhase(j,'sitting',.8);j.elapsed=(1-p)*.8;visual(j);return;
  }
  const visited=j.outbound.path.filter((_,i)=>j.outbound.lengths[i]<j.outboundDistance-EPS);
  const path=clean([[j.x,j.y],...visited.reverse(),agent(j.agentId).feet]);
  j.returnStart=j.outboundDistance;
  if(path.length>1)startTravel(j,'returning',path);
  else setPhase(j,'turningToSit',.6);
  // Preserve current position, heading and height until the next frame.
 }
 function begin(d,slot){
  const a=agent(d.agentId),path=officeMeetingRoute(a,d.roomId,slot),outbound=measured(path),room=OFFICE_MEETING_ROOMS[d.roomId];
  const doorIndex=outbound.path.findIndex(p=>distance(p,room.door)<EPS);
  const j={...d,slot,phase:'rising',elapsed:0,duration:.85,phaseProgress:0,
   x:a.feet[0],y:a.feet[1],height:a.height,rise:0,moving:false,speed:0,traveled:0,gaitPhase:0,
   directionX:0,directionY:1,facingAngle:0,targetFacingAngle:0,outbound,route:outbound,routeTraveled:0,
   outboundDistance:0,doorDistance:outbound.lengths[doorIndex],returnStart:0};
  journeys.set(d.agentId,j);
  if(flow.state.reducedMotion){
   const end=path.at(-1);j.x=end[0];j.y=end[1];j.outboundDistance=outbound.length;
   j.phase='meeting';j.duration=Infinity;j.facingAngle=Math.atan2(room.focus[0]-j.x,room.focus[1]-j.y);visual(j);
  }
  publish();
 }
 function reconcile(){
  for(const j of [...journeys.values()]){
   if(desired.get(j.agentId)?.key!==j.key)returnHome(j);
  }
  if(flow.state.paused)return;
  for(const d of desired.values()){
   if(journeys.has(d.agentId)||flow.state.active?.agentId===d.agentId)continue;
   const occupied=new Set([...journeys.values()].filter(j=>j.roomId===d.roomId).map(j=>j.slot));
   const slot=[0,1,2,3].find(s=>!occupied.has(s));if(slot!==undefined)begin(d,slot);
  }
 }
 function start(roomId,ids,options={}){
  if(flow.state.observational)return reject('No modo ao vivo, as reuniões são informadas pelo OpenBot.');
  if(!OFFICE_MEETING_ROOMS[roomId])return reject('Selecione uma das quatro salas de reunião.');
  const selected=Array.isArray(ids)?[...new Set(ids)]:[];
  if(!selected.length||selected.length>4||selected.some(id=>!valid(id)))return reject('Selecione entre um e quatro agentes do lounge.');
  if(state.meetings.some(m=>m.roomId===roomId)||selected.some(id=>desired.has(id)||journeys.has(id)))return reject('Aguarde a reunião atual e o retorno dos participantes.');
  const id='demo-meeting-'+(++sequence),duration=Number.isFinite(options.duration)?Math.max(0,options.duration):8;
  demos.set(roomId,{id,agentIds:selected,duration,elapsed:0});
  for(const agentId of selected)desired.set(agentId,{agentId,roomId,identity:agent(agentId).identity||agentId,key:id+':'+agentId,mode:'demo'});
  reconcile();publish();return {ok:true};
 }
 function end(roomId){
  if(!OFFICE_MEETING_ROOMS[roomId])return reject('Sala de reunião inválida.');
  if(flow.state.observational)return reject('No modo ao vivo, o encerramento é informado pelo OpenBot.');
  for(const [id,d] of desired)if(d.roomId===roomId)desired.delete(id);
  demos.delete(roomId);reconcile();publish();return {ok:true};
 }
 function sync(roster,{connected=true,collectedAt}={}){
  if(!flow.state.observational)return false;
  if(connected&&Number.isFinite(collectedAt)&&collectedAt<lastCollectedAt)return false;
  if(Number.isFinite(collectedAt))lastCollectedAt=Math.max(lastCollectedAt,collectedAt);
  const next=new Map();
  if(connected&&Array.isArray(roster))for(const record of roster){
   const {id,identity,collaboration}=record;
   if(!valid(id)||!record.observed||!identity||!confirmedStates.has(record.status)||!collaboration?.id||!OFFICE_MEETING_ROOMS[collaboration.room])continue;
   next.set(id,{agentId:id,roomId:collaboration.room,identity,key:JSON.stringify([identity,collaboration.id,collaboration.room]),mode:'live'});
  }
  let changed=desired.size!==next.size;
  if(!changed)for(const [id,d] of next)if(desired.get(id)?.key!==d.key){changed=true;break;}
  if(changed){desired.clear();for(const [id,d] of next)desired.set(id,d);}
  reconcile();if(changed)publish();return changed;
 }
 function transition(j){
  if(j.phase==='rising')startTravel(j,'outbound',j.outbound.path);
  else if(j.phase==='outbound')setPhase(j,'meeting');
  else if(j.phase==='returning'){
   const home=agent(j.agentId).feet;j.x=home[0];j.y=home[1];j.outboundDistance=0;setPhase(j,'turningToSit',.6);
  }else if(j.phase==='turningToSit'){j.facingAngle=0;setPhase(j,'sitting',.8);}
  else if(j.phase==='sitting')complete(j);
 }
 function advanceJourney(j,dt){
  let remaining=dt,guard=0;
  while(remaining>EPS&&journeys.has(j.agentId)&&guard++<12){
   const step=Math.min(remaining,Math.max(0,j.duration-j.elapsed));
   j.elapsed+=step;remaining-=step;visual(j,step);
   if(j.elapsed>=j.duration-EPS){transition(j);if(journeys.has(j.agentId))visual(j);}else break;
  }
 }
 function update(dt){
  reconcile();
  if(flow.state.paused||!Number.isFinite(dt)||dt<=0)return state;
  const elapsed=dt*flow.state.speed;state.time+=elapsed;
  for(const j of [...journeys.values()]){
   if(flow.state.reducedMotion){
    if(returningPhases.has(j.phase)){complete(j);continue;}
    if(j.phase!=='meeting'){
     const end=j.outbound.path.at(-1);j.x=end[0];j.y=end[1];j.outboundDistance=j.outbound.length;setPhase(j,'meeting');visual(j,.5);
    }
    j.elapsed+=elapsed;
   }else advanceJourney(j,elapsed);
  }
  for(const [roomId,demo] of demos){
   if(demo.agentIds.every(id=>journeys.get(id)?.phase==='meeting'&&journeys.get(id)?.roomId===roomId)){
    // Count only time after the last participant arrived, including large dt.
    const together=Math.min(elapsed,...demo.agentIds.map(id=>journeys.get(id).elapsed));
    demo.elapsed+=together;if(demo.elapsed>=demo.duration)end(roomId);
   }
  }
  reconcile();return state;
 }
 function pose(id){
  const j=journeys.get(id);if(!j)return null;
  const {route,outbound,...visualPose}=j,a=agent(id);
  return {...visualPose,actorVisible:true,emptySeat:true,opacity:1,handoffReady:false,
   gaitStrength:flow.state.reducedMotion?0:clamp(j.speed/SPEED),reducedMotion:flow.state.reducedMotion,
   status:a.status,task:a.task};
 }
 function reset(){journeys.clear();desired.clear();demos.clear();lastCollectedAt=-Infinity;state.time=0;publish();return state;}
 return {state,start,end,sync,update,pose,reset,isAway:id=>journeys.has(id),
  get busy(){return [...journeys.values()].some(j=>j.phase!=='meeting');}};
}
