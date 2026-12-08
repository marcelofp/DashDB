// Canvas coordinates follow office-fixed-v3.png (1672 × 941).
import {AGENTS} from './config.js';

const demoProjects = new Map(AGENTS.map(agent => [agent.id, agent.project]));
const wall = [
  [[555,69],[899,63],[898,234],[560,243]],
  [[917,61],[1240,51],[1239,224],[919,231]]
];
const teal = '#58ecff', violet = '#db91ff';
const roomLights = {
  command:[335,325,112], projects:[165,482,78], integrations:[105,787,83],
  quality:[1538,412,91], innovation:[1490,620,97]
};

// Only observed identities can populate the live boards, including people
// without a fixed seat. The bars compare agent counts, never task progress.
export function officeBoards({liveMode,connected,agents=[],events=[],time=0,reducedMotion=false}) {
  const offline = liveMode && !connected;
  const roster = offline ? [] : agents.filter(agent => !liveMode ||
    (agent.observed && agent.identity && ['work','review','approval','idle'].includes(agent.status)));
  const active = roster.filter(agent => agent.status==='work' || agent.status==='approval' ||
    agent.needsApproval || (!liveMode && agent.status==='review'));
  active.sort((a,b) => Number(!!b.needsApproval)-Number(!!a.needsApproval));
  const counts = new Map();
  for (const agent of active) {
    const project = liveMode ? agent.workProject : agent.project || demoProjects.get(agent.id);
    if (project && project!=='Todos') counts.set(project,(counts.get(project)||0)+1);
  }
  const projects = [...counts].sort((a,b)=>b[1]-a[1]).slice(0,4);
  const page = reducedMotion ? 0 : Math.floor(time/10) % Math.max(1,Math.ceil(active.length/4));
  const activities = active.slice(page*4,page*4+4).map(agent => {
    const waiting = agent.needsApproval || agent.status==='approval';
    const label = agent.needsApproval ? 'Aguardando aprovação' : agent.subject || agent.task ||
      (waiting ? 'Em espera' : 'Atividade em andamento');
    return [agent.name+' · '+label, waiting ? '#ffbc44' : agent.status==='review' ? teal : '#4dffa9'];
  });
  const rooms = new Set(roster.map(agent=>agent.collaboration?.room).filter(Boolean));
  const receipt = events.find(event => liveMode
    ? event.type==='completion' && roster.some(agent=>agent.identity===event.identity && agent.completion && agent.completion.at===event.at)
    : event.type==='delivered');
  return {offline,projects,activities,rooms,receipt};
}

function polygon(ctx,points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
  ctx.closePath();
}

function fitText(ctx,text,width) {
  if(ctx.measureText(text).width<=width) return text;
  let lo=0, hi=text.length;
  while(hi-lo>1) {
    const mid=(lo+hi)>>1;
    if(ctx.measureText(text.slice(0,mid)+'…').width>width) hi=mid;
    else lo=mid;
  }
  return text.slice(0,lo).trimEnd()+'…';
}

function board(ctx,index,title,rows,empty,accent) {
  const corners=wall[index], [[x,y],[right,top],,[left,bottom]]=corners;
  const w=right-x, h=bottom-y;
  ctx.save();
  polygon(ctx,corners);
  ctx.clip();
  // Paint the entire quadrilateral before skewing the lettering. This also
  // hides the percentages baked into the wall during disconnect and startup.
  const background=ctx.createLinearGradient(x,y,right,bottom);
  background.addColorStop(0,'#102b60');background.addColorStop(1,'#060f26');
  ctx.fillStyle=background;
  ctx.fillRect(x-4,top-4,w+8,h+24);
  ctx.transform(1,(top-y)/w,(left-x)/h,1,x,y);
  ctx.shadowColor='#587bff';ctx.shadowBlur=5;
  ctx.fillStyle='#f2f7ff';ctx.font='bold 21px "Open Sans", sans-serif';
  ctx.fillText(title,15,28);ctx.shadowBlur=0;
  ctx.fillStyle=accent?'#69f8ff':'#3266a4';ctx.fillRect(14,39,w-31,1.5);
  ctx.font='16px "Open Sans", sans-serif';
  if (!rows.length) {
    ctx.fillStyle='#bed6ff';ctx.fillText(empty,15,76);
  }
  for (const [i,[text,value]] of rows.entries()) {
    const line=65+i*30;
    ctx.fillStyle='#f0f7ff';
    if(index===0) {
      ctx.fillText(fitText(ctx,text,w-164),15,line);
      ctx.lineWidth=7;ctx.lineCap='round';
      const start=w-137, width=78;
      for(const [length,color] of [[width,'#204479'],[width*value/rows[0][1],teal]]) {
        ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(start,line-6);
        ctx.lineTo(start+length,line-6);ctx.stroke();
      }
      ctx.textAlign='right';ctx.fillText(String(value),w-19,line);ctx.textAlign='left';
    } else {
      ctx.fillStyle=value;ctx.shadowColor=value;ctx.shadowBlur=6;
      ctx.beginPath();ctx.arc(20,line-6,4.3,0,Math.PI*2);ctx.fill();
      ctx.shadowBlur=0;ctx.fillStyle='#eaf2ff';ctx.fillText(fitText(ctx,text,w-55),34,line);
    }
    if(i<rows.length-1) {ctx.fillStyle='#234473';ctx.fillRect(15,line+9,w-32,1);}
  }
  ctx.restore();
}

function glow(ctx,x,y,radius,color,strength) {
  ctx.save();
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=strength;
  const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
  gradient.addColorStop(0,color);gradient.addColorStop(1,color+'00');
  ctx.fillStyle=gradient;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  ctx.restore();
}

// Register individual lenses to the two photographed racks, including the
// diagonal rows. Painting an unlit lens avoids adding white to a saturated LED.
const lenses=[
  [60,732,teal],[92,720,violet],[60,756,violet],[86,744,violet],
  [62,769,violet],[68,767,violet],[74,764,violet],[80,762,violet],[86,758,violet],
  [60,781,teal],[62,801,violet],[85,790,violet],[62,816,teal],[86,805,teal],
  [61,841,violet],[61,853,teal],[117,711,teal],[143,696,violet],[117,730,violet],
  [137,720,violet],[118,744,violet],[123,741,teal],[128,739,teal],[132,737,teal],
  [136,735,teal],[114,766,violet],[118,772,teal],[136,763,teal],[116,783,teal],
  [115,792,violet],[117,815,violet],[116,825,teal]
];
function drawRacks(ctx,time,reducedMotion,transfer) {
  for(const [i,[x,y,color]] of lenses.entries()) {
    const cycle=(time*(.65+(i*17%31)*.021)+i*.618034)%1;
    const packet=transfer && Math.abs(i/31-(time%2)/2)<.065;
    const lit=reducedMotion ? i%3===0 : packet || cycle<.115 || (cycle>.26 && cycle<.345);
    ctx.fillStyle=lit ? color : '#111a37da';
    ctx.beginPath();ctx.ellipse(x,y,2.15,1.57,-.43,0,2*Math.PI);ctx.fill();
    if(lit) glow(ctx,x,y,7,color,.54);
  }
}

const monitors=[
  [[1487,389],[1539,382],[1539,418],[1488,425]],
  [[1549,376],[1588,372],[1588,405],[1549,411]],
  [[1559,415],[1585,411],[1587,423],[1560,427]]
];

// The small chart in Projects mirrors the same confirmed counts as the wall.
function drawProjects(ctx,projects) {
  if(!projects.length)return;
  ctx.save();
  ctx.shadowColor='#42dbff';ctx.shadowBlur=7;ctx.fillStyle='#58e7ffbb';
  for(const [i,[,count]] of projects.entries()) {
    const height=35*count/projects[0][1];
    ctx.fillRect(178-i*12,438-height,6,height);
  }
  ctx.fillRect(135,441,53,1);
  ctx.restore();
}

const windows=[[1334,48],[1360,38],[1404,67],[1437,80],[1467,79],[1506,37],
  [1518,62],[1548,64],[1574,116],[1605,71],[1632,82],[1655,151]];
function drawSkyline(ctx,time) {
  for(const [i,[x,y]] of windows.entries()) {
    const period=23+i*2.6;
    const phase=((time+i*11.2)%period)/period;
    if(phase<.25) glow(ctx,x,y,4,i%3?teal:'#ffcd86',.46*Math.sin(phase*Math.PI*4));
  }
}

function drawQuality(ctx,time,active) {
  for (const [i,quad] of monitors.entries()) {
    const [[x,y],[right,top],,[left,bottom]]=quad;
    const w=right-x,h=bottom-y;
    ctx.save();polygon(ctx,quad);ctx.clip();
    ctx.transform(1,(top-y)/w,(left-x)/h,1,x,y);
    ctx.fillStyle='#05224ac4';ctx.fillRect(-2,-2,w+4,h+4);
    ctx.fillStyle='#67e7fc';ctx.fillRect(3,2,w*.54,1.5);
    const count=i===2?1:4;
    for(let row=0;row<count;row++) {
      const highlight=active && Math.floor(time*.7+i)%count===row;
      const baseline=6+row*6;
      ctx.fillStyle=highlight?'#abfff4':'#539fd9';
      ctx.fillRect(3,baseline,2,2);ctx.fillRect(8,baseline,w*(.4+((row+i)%3)*.1),1.5);
    }
    ctx.restore();
  }
}

// Rotate a triangulated sphere and fade its rear edges for depth on the flat plate.
const globePoints=[];
const edges=[];
const sectors=9;
for(let j=0;j<=6;j++) {
  const latitude=(j-3)*Math.PI/6;
  for(let i=0;i<sectors;i++) {
    const longitude=(i+.5*(j%2))*2*Math.PI/sectors;
    globePoints.push([Math.cos(latitude)*Math.cos(longitude),Math.sin(latitude),Math.cos(latitude)*Math.sin(longitude)]);
    const at=j*sectors+i;
    if(j>0 && j<6)edges.push([at,j*sectors+(i+1)%sectors]);
    if(j<6)edges.push([at,at+sectors]);
    if(j>0 && j<5)edges.push([at,(j+1)*sectors+(i+(j%2?1:-1)+sectors)%sectors]);
  }
}
function drawGlobe(ctx,angle) {
  ctx.save();ctx.translate(1490,605);
  glow(ctx,0,0,54,'#9a56ff',.26);
  ctx.strokeStyle='#bd95ff';ctx.shadowColor='#aa52ff';ctx.shadowBlur=7;
  ctx.beginPath();ctx.arc(0,0,40,0,Math.PI*2);ctx.stroke();
  const sin=Math.sin(angle),cos=Math.cos(angle);
  const projected=globePoints.map(([x,y,z])=>[40*(x*cos-z*sin),40*y, x*sin+z*cos]);
  ctx.save();ctx.rotate(-.19);
  for (const front of [false,true]) {
    ctx.globalAlpha=front ? .92 : .16;ctx.lineWidth=front ? 1.35 : .9;
    ctx.strokeStyle=front?'#edccff':'#ac77ff';ctx.beginPath();
    for(const [a,b] of edges) {
      const p=projected[a],q=projected[b];
      if((p[2]+q[2]>0)!==front)continue;
      ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.translate(5,59);
  ctx.strokeStyle='#dba5ff';ctx.lineWidth=1.4;
  ctx.beginPath();ctx.ellipse(0,0,42,9,0,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle=teal;ctx.beginPath();ctx.ellipse(0,0,25,5.4,0,0,Math.PI*2);ctx.stroke();
  glow(ctx,0,0,15,teal,.56);
  ctx.restore();
}

const animation=new WeakMap();
export function drawOfficeEnvironment(ctx,{time=0,reducedMotion=false,liveMode=false,connected=false,agents=[],events=[],selectedRoom}={}) {
  const data=officeBoards({liveMode,connected,agents,events,time,reducedMotion});
  const elapsed=reducedMotion?0:time;
  let state=animation.get(ctx);
  if(!state || time<state.time) {
    state={time,angle:.36,receipt:null,flashUntil:-1};
    animation.set(ctx,state);
  }
  const dt=Math.min(.25,time-state.time);
  state.time=time;
  if(!reducedMotion && !data.rooms.has('innovation') && selectedRoom!=='innovation') {
    state.angle+=dt*(.15+.035*Math.sin(time*.23));
  }
  if(data.receipt && state.receipt!==data.receipt.id) {
    state.receipt=data.receipt.id;
    state.flashUntil=time+1.4;
  }
  ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.lineWidth=1;ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const waiting=data.offline?'Aguardando dados do OpenBot':'';
  const flash=!reducedMotion && !!data.receipt && time<state.flashUntil;
  board(ctx,0,'Agentes por projeto',data.projects,waiting||'Nenhum projeto ativo identificado',flash);
  board(ctx,1,'Atividades em andamento',data.activities,waiting||'Nenhuma atividade em andamento',false);
  drawProjects(ctx,data.projects);
  drawSkyline(ctx,elapsed);
  drawRacks(ctx,elapsed,reducedMotion,data.rooms.has('integrations'));
  drawQuality(ctx,elapsed,data.rooms.has('quality')||(!liveMode && agents.some(a=>a.status==='review')));
  drawGlobe(ctx,state.angle);
  for(const [room,[x,y,r]] of Object.entries(roomLights)) {
    if(room===selectedRoom || data.rooms.has(room))glow(ctx,x,y,r,room==='innovation'?violet:teal,.14);
  }
  glow(ctx,1344,155,95,'#788aff',.055+.025*Math.sin(elapsed*.20));
  ctx.restore();
}
