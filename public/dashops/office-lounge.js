import {LOUNGE_AGENTS,LOUNGE_BY_ID,LOUNGE_COLORS} from './lounge-map.js';
import {drawLoungeActor,loungeActorMetrics} from './lounge-actor.js';
import {drawLoungeStanding} from './lounge-standing.js?v=23';
import {drawLoungeBlink} from './lounge-blink.js';
import {drawLoungeStatus,drawTabletActivity} from './lounge-details.js?v=22';

/** The office background is drawn by the caller. All lounge coordinates and
 * their animation remain in the untouched source image's 1672 × 941 space. */
export const OFFICE_LOUNGE=Object.freeze({scale:.78,x:315,y:210,commandReceive:Object.freeze([230,160])});
const COMMAND=Object.freeze({scale:1.2,x:206,y:60,tabletop:285});
const TAU=Math.PI*2,neutral='#a9b9cd';
const clamp=value=>Math.max(0,Math.min(1,value));
const shapes=new WeakMap();
const roster=LOUNGE_AGENTS.filter(agent=>agent.id!=='rugal');
const roomForegroundPaths=new Map();
// These are narrow foreground structures already visible in the office art,
// not a rectangular copy of a room. Glass stays transparent around the visitor.
const ROOM_FOREGROUND={
 projects:{inside:(x,y)=>x<=354&&y>=390&&y<=635,
  frame:'M271 337L276 340L276 635L271 638Z M319 370L323 373L323 612L319 615Z M366 397L371 400L371 589L366 592Z',
  furniture:'M108 492L205 482L269 508L193 535L111 517Z M150 521L156 523L153 564L148 563Z M232 521L237 518L237 556L232 558Z',
  behindFurniture:(x,y)=>y<546},
 integrations:{inside:(x,y)=>x<=321&&y>=650,
  frame:'M234 620L239 624L239 941L234 941Z M282 659L286 663L286 941L282 941Z M326 698L331 702L331 941L326 941Z'},
 quality:{inside:(x,y)=>x>=1363&&y>=350&&y<=515,
  frame:'M1394 325L1399 325L1399 490L1394 488Z M1666 329H1671V494H1666Z',
  furniture:'M1439 416L1562 402L1630 428L1579 454L1444 437Z M1468 436L1474 438L1475 477L1470 478Z M1596 443L1602 441L1602 477L1596 479Z',
  behindFurniture:(x,y)=>y<480},
 innovation:{inside:(x,y)=>x>=1369&&y>=570&&y<=748,
  frame:'M1383 535L1388 538L1388 735L1383 733Z M1666 537H1671V731H1666Z',
  furniture:'M1435 664C1435 646 1550 646 1550 665L1548 699C1543 721 1442 722 1437 700Z',
  behindFurniture:(x,y)=>y<718}
};

function transformedRect(rect,layout){
 const [x,y,w,h]=rect;
 return [layout.x+x*layout.scale,layout.y+y*layout.scale,w*layout.scale,h*layout.scale];
}

/** Button/hit bounds in office pixels. Nameplate and full armchair share one
 * target; Rugal has separate bounds above the command desk. */
export function officeAgentRect(source){
 const agent=typeof source==='string'?LOUNGE_BY_ID.get(source):source;
 if(!agent?.body||!agent?.head||!agent?.card)return null;
 if(agent.id==='rugal')return transformedRect([60,99,96,(COMMAND.tabletop-COMMAND.y)/COMMAND.scale-99],COMMAND);
 const [bx,by,bw,bh]=agent.body,[cx,cy,cw,ch]=agent.card,[hx,hy,hw,hh]=agent.head;
 const left=Math.min(bx,cx,hx),top=Math.min(by,cy,hy-1);
 const right=Math.max(bx+bw,cx+cw,hx+hw),bottom=Math.max(by+bh,cy+ch,hy+hh,agent.feet[1]+3);
 return transformedRect([left,top,right-left,bottom-top],OFFICE_LOUNGE);
}

function chairShape(agent){
 if(shapes.has(agent))return shapes.get(agent);
 const [, ,bw]=agent.body,fy=agent.feet[1];
 const row=fy<400?0:fy<600?1:fy<800?2:3;
 const offsets={noah:-1.5,joe:-1.5,max:-1.5,nick:-2,tony:2,jack:.5,luna:-2.5,sam:-1.5,victor:-1,emma:-.5,sofia:-2,ben:-2,oliver:.5,eva:0,mia:-2};
 const cx=agent.feet[0]+(offsets[agent.id]||0),width=bw*[.94,.99,.98,.985][row];
 const top=fy-[95,102,108,113][row],bottom=fy-[9,12,13,15][row];
 const left=cx-width/2,height=bottom-top,X=n=>left+n*width,Y=n=>top+n*height;
 // Measured upholstery outline, independent of the robot silhouette. The
 // separate pedestal paths deliberately leave the new floor visible between
 // its narrow brass arms instead of copying a triangle of the old floor.
 const chair=new Path2D(`M ${X(.5)} ${Y(0)}
 C ${X(.30)} ${Y(-.01)} ${X(.16)} ${Y(.01)} ${X(.11)} ${Y(.16)}
 C ${X(.08)} ${Y(.22)} ${X(.07)} ${Y(.29)} ${X(.03)} ${Y(.33)}
 C ${X(-.005)} ${Y(.36)} ${X(0)} ${Y(.40)} ${X(.025)} ${Y(.46)}
 L ${X(.055)} ${Y(.81)}
 C ${X(.065)} ${Y(.96)} ${X(.12)} ${Y(1)} ${X(.16)} ${Y(1)}
 L ${X(.84)} ${Y(1)}
 C ${X(.90)} ${Y(1)} ${X(.945)} ${Y(.96)} ${X(.955)} ${Y(.81)}
 L ${X(.98)} ${Y(.46)}
 C ${X(1.005)} ${Y(.40)} ${X(1.005)} ${Y(.36)} ${X(.97)} ${Y(.33)}
 C ${X(.94)} ${Y(.29)} ${X(.92)} ${Y(.17)} ${X(.87)} ${Y(.10)}
 C ${X(.79)} ${Y(.01)} ${X(.68)} ${Y(-.01)} ${X(.5)} ${Y(0)} Z`);
 const stand=new Path2D();
 stand.rect(cx-2,bottom-1,4,fy-bottom-1);
 for(const sign of [-1,1])stand.addPath(new Path2D(`M ${cx-sign} ${bottom+3} L ${cx+sign*width*.25} ${fy-2} L ${cx+sign*width*.25} ${fy} L ${cx+sign} ${bottom+5} Z`));
 const empty=new Path2D();empty.addPath(chair);empty.addPath(stand);
 const metrics=loungeActorMetrics(agent),occupied=new Path2D();
 occupied.addPath(empty);occupied.addPath(new Path2D(metrics.head));
 // Close only the neck bridge. The full torso, tablet and hands are already
 // within the chair silhouette, so no artificial shoulder crop is needed.
 const [hx,hy,hw,hh]=agent.head;
 occupied.rect(hx+hw*.36,hy+hh-4,hw*.28,Math.max(8,top+8-(hy+hh-4)));
 for(const leg of metrics.legs)for(const segment of [leg.thigh,leg.shin,leg.boot])occupied.addPath(new Path2D(segment));
 const card=new Path2D();card.roundRect(...agent.card,9);
 const result={chair,empty,occupied,card,top,bottom};shapes.set(agent,result);return result;
}

function sourceArt(ctx,image,path){
 ctx.save();ctx.clip(path);ctx.drawImage(image,0,0);ctx.restore();
}

function floorLight(ctx,agent,status,selected){
 const [cx,cy,rx,ry]=agent.neon,color=LOUNGE_COLORS[status]||neutral;
 ctx.save();
 const shadow=ctx.createRadialGradient(cx,cy,4,cx,cy,rx+14);
 shadow.addColorStop(0,'#0008');shadow.addColorStop(1,'#0000');
 ctx.fillStyle=shadow;ctx.beginPath();ctx.ellipse(cx,cy+2,rx+14,ry+7,0,0,TAU);ctx.fill();
 // Light belongs to the new floor. Only a soft reflection and emission are
 // composited here; no old floor pixels enter the new office.
 ctx.save();ctx.translate(cx,cy+3);ctx.scale(1,(ry+12)/(rx+16));
 const spill=ctx.createRadialGradient(0,0,rx*.12,0,0,rx+16);
 spill.addColorStop(0,color+'25');spill.addColorStop(.64,color+'42');spill.addColorStop(1,color+'00');
 ctx.fillStyle=spill;ctx.beginPath();ctx.arc(0,0,rx+16,0,TAU);ctx.fill();ctx.restore();
 ctx.strokeStyle=color;ctx.lineWidth=6;ctx.shadowColor=color;ctx.shadowBlur=15;ctx.globalAlpha=.60;
 ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,TAU);ctx.stroke();
 ctx.lineWidth=selected?3.8:3.2;ctx.shadowBlur=8;ctx.globalAlpha=1;ctx.stroke();
 ctx.shadowBlur=2.5;ctx.strokeStyle='#f1fff0';ctx.globalAlpha=.94;ctx.lineWidth=1.4;ctx.stroke();
 // The near edge reflects as a second, softer arc on the polished office
 // floor; it is light only, with no sampled floor texture or opaque backing.
 ctx.beginPath();ctx.ellipse(cx,cy+3.3,rx*.985,ry,0,0,Math.PI);
 ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=6;ctx.globalAlpha=.76;ctx.lineWidth=2.1;ctx.stroke();
 ctx.shadowBlur=2;ctx.strokeStyle='#efffff';ctx.globalAlpha=.55;ctx.lineWidth=.75;ctx.stroke();
 ctx.restore();
}

function drawSeat(ctx,source,agent,pose,options){
 const {image,chairs,flow,reducedMotion,liveMode,connected,selectedId}=options;
 const mask=chairShape(source),away=!!pose?.actorVisible,status=agent?.status||source.status;
 floorLight(ctx,source,status,selectedId===source.id);
 sourceArt(ctx,away?chairs:image,away?mask.empty:mask.occupied);
 sourceArt(ctx,image,mask.card);
 ctx.save();ctx.clip(mask.card);drawLoungeStatus(ctx,source,status,image);ctx.restore();
 if(!away){
  ctx.save();ctx.clip(mask.occupied);
  drawLoungeBlink(ctx,image,source,flow.state.time,{reducedMotion});
  if(!reducedMotion&&(!liveMode||(connected&&['work','review'].includes(status)))){
   drawTabletActivity(ctx,source,flow.state.time,source.id===(selectedId?.id||selectedId)?.toString()? .18:.065);
  }
  ctx.restore();
 }
}

function drawRoomForeground(ctx,pose,officeFloor){
 if(!officeFloor||!pose.roomId)return;
 const room=ROOM_FOREGROUND[pose.roomId];if(!room)return;
 const {x,y,scale}=OFFICE_LOUNGE,wx=x+pose.x*scale,wy=y+pose.y*scale;
 if(!room.inside(wx,wy))return;
 const data=room.frame+(room.furniture&&room.behindFurniture(wx,wy)?' '+room.furniture:'');
 if(!roomForegroundPaths.has(data))roomForegroundPaths.set(data,new Path2D(data));
 const height=Math.max(1,pose.height*scale);
 ctx.save();
 // Undo only the lounge transform: any outer HiDPI/viewport transform stays.
 ctx.transform(1/scale,0,0,1/scale,-x/scale,-y/scale);
 ctx.beginPath();ctx.rect(wx-height*.46,wy-height-5,height*.92,height+13);ctx.clip();
 ctx.clip(roomForegroundPaths.get(data));ctx.drawImage(officeFloor,0,0);ctx.restore();
}

function drawVisitor(ctx,source,pose,{image,standing,reducedMotion,officeFloor}){
 const blend=clamp((pose.rise||0)*5),upright=blend*blend*(3-2*blend);
 ctx.save();
 const ground=ctx.createRadialGradient(pose.x,pose.y+1,0,pose.x,pose.y+1,37);
 ground.addColorStop(0,'#0008');ground.addColorStop(1,'#0000');ctx.fillStyle=ground;
 ctx.beginPath();ctx.ellipse(pose.x,pose.y+2,37,7,0,0,TAU);ctx.fill();
 if(upright<1)drawLoungeActor(ctx,image,{x:pose.x,y:pose.y,height:loungeActorMetrics(source).standingHeight,moving:0,rise:0,opacity:1-upright,sourceAgent:source});
 ctx.globalAlpha*=upright;
 drawLoungeStanding(ctx,standing,{x:pose.x,y:pose.y,height:pose.height,phase:pose.gaitPhase,moving:reducedMotion?0:pose.gaitStrength,facingAngle:pose.facingAngle,directionX:pose.directionX,directionY:pose.directionY,rise:pose.rise,sourceAgent:source});
 ctx.restore();
 drawRoomForeground(ctx,pose,officeFloor);
}

function drawCommand(ctx,{image,flow,reducedMotion,liveMode,connected}){
 const source=LOUNGE_BY_ID.get('rugal'),status=flow.state.agents.find(agent=>agent.id==='rugal')?.status||source.status;
 ctx.save();ctx.beginPath();ctx.rect(250,160,190,COMMAND.tabletop-160);ctx.clip();
 ctx.translate(COMMAND.x,COMMAND.y);ctx.scale(COMMAND.scale,COMMAND.scale);
 const mask=new Path2D();
 mask.ellipse(108.5,127.8,38,28.8,0,0,TAU);
 mask.addPath(new Path2D('M98 149H121V158Q134 154 143 170L148 181L144 198H62L65 177L75 163Q82 155 98 158Z'));
 sourceArt(ctx,image,mask);ctx.clip(mask);
 drawLoungeBlink(ctx,image,source,flow.state.time,{reducedMotion});
 if(!reducedMotion&&(!liveMode||(connected&&['work','review'].includes(status))))drawTabletActivity(ctx,source,flow.state.time,.18);
 ctx.restore();
}

function drawHandoff(ctx,pose){
 const progress=clamp(pose.phaseProgress||0),x=398+Math.sin(progress*Math.PI/2)*32,y=266-Math.sin(progress*Math.PI)*9;
 ctx.save();ctx.translate(x,y);ctx.transform(1,-.12,-.13,1,0,0);
 const glow=ctx.createLinearGradient(0,-16,0,16);glow.addColorStop(0,'#bc72ff9c');glow.addColorStop(1,'#43319b88');
 ctx.fillStyle=glow;ctx.shadowColor='#b85dff';ctx.shadowBlur=14;ctx.strokeStyle='#eccaff';ctx.lineWidth=1.6;
 ctx.beginPath();ctx.roundRect(-29,-16,58,32,4);ctx.fill();ctx.stroke();
 ctx.shadowBlur=3;ctx.strokeStyle='#8cf6ff';ctx.lineWidth=1.5;
 for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-20,-8+i*7);ctx.lineTo(-3-i*3,-8+i*7);ctx.stroke();}
 ctx.beginPath();ctx.arc(15,1,7,0,TAU);ctx.stroke();ctx.beginPath();ctx.moveTo(11,1);ctx.lineTo(14,4);ctx.lineTo(20,-3);ctx.stroke();ctx.restore();
}

/** Draw after office-lounge-floor.png. Seated art, clean chairs and moving
 * actors share one depth-sorted painter pass. The original PNGs stay intact. */
export function drawOfficeLounge(ctx,options){
 const {image,chairs,standing,flow,meetings}=options;
 if(!image||!chairs||!standing||!flow?.state)return;
 const meetingPoses=new Map(roster.map(source=>[source.id,meetings?.pose(source.id)]));
 const poses=new Map(roster.map(source=>[source.id,meetingPoses.get(source.id)||flow.pose(source.id)]));
 const activeId=flow.state.active?.agentId;
 // Receiving a demand belongs to the command flow. A meeting pose can move
 // the same agent elsewhere, but must never fabricate a command handoff.
 const commandPose=activeId&&!meetingPoses.get(activeId)?poses.get(activeId):null;
 const agents=new Map(flow.state.agents.map(agent=>[agent.id,agent]));
 drawCommand(ctx,options);
 const jobs=roster.map(source=>({depth:source.feet[1],kind:0,draw:()=>drawSeat(ctx,source,agents.get(source.id),poses.get(source.id),options)}));
 for(const source of roster){
  const pose=poses.get(source.id);
  if(pose?.actorVisible)jobs.push({depth:pose.y,kind:1,draw:()=>drawVisitor(ctx,source,pose,options)});
 }
 jobs.sort((a,b)=>a.depth-b.depth||a.kind-b.kind);
 ctx.save();ctx.translate(OFFICE_LOUNGE.x,OFFICE_LOUNGE.y);ctx.scale(OFFICE_LOUNGE.scale,OFFICE_LOUNGE.scale);
 for(const job of jobs)job.draw();
 ctx.restore();
 if(commandPose?.handoffReady)drawHandoff(ctx,commandPose);
}
