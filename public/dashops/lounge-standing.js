import {LOUNGE_STRIDE_RATIO} from './lounge-flow.js?v=23';
import {glyphs} from './lounge-details.js?v=22';

// Four upright, reference-derived views in the 1774 × 887 transparent atlas.
// Only the limbs articulate. The crown, visor, hands and tablet remain one
// rigid photographic surface, preserving their materials and proportions.
const HEIGHT=784,HEAD_WIDTH=287,TAU=Math.PI*2;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const finite=(n,f=0)=>Number.isFinite(n)?n:f;
const translate=(x,y)=>[1,0,0,1,x,y];
const paths=new Map();
const path=s=>{if(!paths.has(s))paths.set(s,new Path2D(s));return paths.get(s);};
export function transformStandingPoint(m,p){return [m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];}
function compose(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
function bone(a,b,c,d){
 const vx=b[0]-a[0],vy=b[1]-a[1],length=Math.hypot(vx,vy)||1;
 const ux=vx/length,uy=vy/length,dx=d[0]-c[0],dy=d[1]-c[1],target=Math.hypot(dx,dy)||1;
 const tx=dx/target,ty=dy/target,stretch=target/length;
 const m=[tx*stretch*ux+ty*uy,ty*stretch*ux-tx*uy,tx*stretch*uy-ty*ux,ty*stretch*uy+tx*ux,0,0];
 m[4]=c[0]-m[0]*a[0]-m[2]*a[1];m[5]=c[1]-m[1]*a[0]-m[3]*a[1];return m;
}
const rect=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}Z`;
function frontalLeg(hip,knee,ankle,foot,sign){
 return {hip,knee,ankle,foot,sign,
  thigh:rect(Math.min(hip[0],knee[0])-48,472,99,164),
  shin:rect(Math.min(knee[0],ankle[0])-47,598,100,183),
  boot:rect(foot[0]-61,741,122,101)};
}
const leftLeg={hip:[680,495],knee:[688,611],ankle:[713,777],foot:[667,837],
 thigh:rect(622,463,134,177),shin:rect(625,600,134,201),boot:rect(576,747,188,95)};
const rightLeg={hip:[1546,495],knee:[1534,611],ankle:[1510,777],foot:[1556,837],
 thigh:rect(1471,463,134,177),shin:rect(1466,600,134,201),boot:rect(1463,747,188,95)};
const VIEWS={
 front:{id:'front',angle:0,anchor:[254,838],headTop:54,side:false,
  upper:'M0 0H444V474H337L278 531H235L175 474H0Z',
  legs:[frontalLeg([202,498],[191,610],[174,752],[172,837],-1),frontalLeg([312,498],[316,610],[331,752],[337,837],1)]},
 left:{id:'left',angle:-Math.PI/2,anchor:[674,837],headTop:53,side:true,
  upper:'M444 0H887V474H750L723 505H653L622 474H444Z',
  legs:[{...leftLeg,sign:-1,far:true},{...leftLeg,sign:1,far:false}]},
 back:{id:'back',angle:Math.PI,anchor:[1115,837],headTop:54,side:false,
  upper:'M887 0H1330V474H1198L1139 531H1097L1037 474H887Z',
  legs:[frontalLeg([1062,498],[1051,609],[1040,752],[1042,836],-1),frontalLeg([1174,498],[1176,609],[1195,752],[1197,836],1)]},
 right:{id:'right',angle:Math.PI/2,anchor:[1547,837],headTop:53,side:true,
  upper:'M1330 0H1774V474H1605L1574 505H1504L1477 474H1330Z',
  legs:[{...rightLeg,sign:-1,far:true},{...rightLeg,sign:1,far:false}]}
};

/** 0 faces the viewer; +PI/2 faces right; PI shows the back. */
export function standingViewForAngle(angle=0){
 const a=Math.atan2(Math.sin(finite(angle)),Math.cos(finite(angle)));
 return Math.abs(a)<Math.PI/4?'front':Math.abs(a)>Math.PI*3/4?'back':a<0?'left':'right';
}
export function standingHeightForAgent(agent){
 return Math.max(1,finite(agent?.head?.[2],80))*HEIGHT/HEAD_WIDTH;
}
export function standingFootCycle(phase){
 const p=phase-Math.floor(phase),stance=.6;
 if(p<stance)return {along:.3-p,lift:0,contact:true};
 const u=(p-stance)/(1-stance),u2=u*u,u3=u2*u;
 return {along:-.3+.6*(3*u2-2*u3)-.4*(2*u3-3*u2+u),lift:Math.sin(Math.PI*u)**2,contact:false};
}

/** Pure pose exposes feet and joints for distance/ground-contact verification. */
export function loungeStandingPose(options={}){
 const view=VIEWS[standingViewForAngle(options.facingAngle)],agent=options.sourceAgent;
 const height=Math.max(1,finite(options.height,standingHeightForAgent(agent))),scale=height/HEIGHT;
 const rise=clamp(finite(options.rise,1)),moving=clamp(options.moving===true?1:finite(options.moving))*rise;
 const phase=finite(options.phase),angle=finite(options.facingAngle);
 const dx=finite(options.directionX,Math.sin(angle)),dy=finite(options.directionY,Math.cos(angle)),length=Math.hypot(dx,dy)||1;
 const direction=[dx/length,dy/length];
 // Crouch proportions belong to the reference, not the output/perspective
 // scale. Enlarging a preview must not push the pelvis through the boots.
 const referenceScale=standingHeightForAgent(agent)/HEIGHT;
 const nativeSeatedHeight=(finite(agent?.feet?.[1],148)-finite(agent?.head?.[1],0))/referenceScale;
 const lowerBy=Math.max(0,HEIGHT-nativeSeatedHeight)*(1-rise);
 const bob=(-8-4*Math.sin(phase*TAU*2)**2)*moving;
 const upper=translate(0,lowerBy+bob),feet=[],limbs=[];
 view.legs.forEach((leg,index)=>{
  const cycle=standingFootCycle(phase+index*.5),along=cycle.along*HEIGHT*LOUNGE_STRIDE_RATIO*moving;
  const lift=cycle.lift*HEIGHT*.024*moving;
  const offset=[direction[0]*along,direction[1]*along-lift];
  const ankle=[leg.ankle[0]+offset[0],leg.ankle[1]+offset[1]];
  const hip=[leg.hip[0],leg.hip[1]+lowerBy+bob];
  // A frontal crouch foreshortens the upper legs under the overlapping shell.
  // Keep those hidden attachment points above the ankle even for the shorter
  // seated references; the rigid torso and its head keep their exact height.
  if(rise<.999)hip[1]=Math.min(hip[1],ankle[1]-20);
  // Front/back foreshortening opens the seated thigh towards the viewer as
  // the hip rises. Profile knees bend in the actual plane of walking.
  let knee=[leg.knee[0]+offset[0]*.45+leg.sign*16*(1-rise),leg.knee[1]+lowerBy*.53+offset[1]*.43+bob*.45];
  if(rise<.999)knee[1]=clamp(knee[1],hip[1]+2,ankle[1]-2);
  if(view.side&&rise>.95){
   const l1=Math.hypot(leg.knee[0]-leg.hip[0],leg.knee[1]-leg.hip[1]);
   const l2=Math.hypot(leg.ankle[0]-leg.knee[0],leg.ankle[1]-leg.knee[1]);
   const vx=ankle[0]-hip[0],vy=ankle[1]-hip[1],d=Math.hypot(vx,vy)||1;
   const alongKnee=clamp((l1*l1-l2*l2+d*d)/(2*d),0,l1);
   const bend=Math.sqrt(Math.max(0,l1*l1-alongKnee*alongKnee));
   const sign=view.id==='right'?-1:1;
   knee=[hip[0]+vx/d*alongKnee-sign*vy/d*bend,hip[1]+vy/d*alongKnee+sign*vx/d*bend];
  }
  feet.push({x:offset[0],y:offset[1],lift,contact:cycle.contact,source:leg.foot,world:[finite(options.x)+((leg.foot[0]-view.anchor[0])+offset[0])*scale,finite(options.y)+((leg.foot[1]-view.anchor[1])+offset[1])*scale]});
  limbs.push({hip,knee,ankle,far:leg.far,parts:[
   {id:`${index}-thigh`,path:leg.thigh,matrix:bone(leg.hip,leg.knee,hip,knee)},
   {id:`${index}-shin`,path:leg.shin,matrix:bone(leg.knee,leg.ankle,knee,ankle)},
   {id:`${index}-boot`,path:leg.boot,matrix:translate(...offset)}
  ]});
 });
 const root=[scale,0,0,scale,finite(options.x)-view.anchor[0]*scale,finite(options.y)-view.anchor[1]*scale];
 return {view:view.id,viewData:view,height,scale,rise,moving,phase,root,upper,feet,limbs,
  parts:[...limbs.flatMap(l=>l.parts),{id:'upper',path:view.upper,matrix:upper}],opacity:clamp(finite(options.opacity,1))};
}

function drawIdentity(ctx,pose,agent){
 if(pose.view!=='front')return;
 const symbols=glyphs[agent?.icon]||glyphs.document;
 ctx.save();ctx.transform(...compose(pose.root,pose.upper));
 for(const [i,x,y,s]of [[0,173,387,1.63],[1,234,314,1.66]]){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.lineWidth=i?1.6:2.4;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=i?'#d3a4ff':'#66efff';ctx.shadowColor=i?'#ac67ff':'#3ddfff';ctx.shadowBlur=3;ctx.stroke(path(symbols[i]));ctx.restore();
 }
 ctx.restore();
}

export function drawLoungeStanding(ctx,image,options={}){
 const pose=loungeStandingPose(options);if(!pose.opacity)return pose;
 ctx.save();ctx.globalAlpha*=pose.opacity;
 // A profile's hidden leg is a separate copy behind the near leg. Its two
 // independent planted feet make a stride visible even in the side views.
 for(const limb of pose.limbs){
  ctx.save();if(limb.far)ctx.filter='brightness(.82)';
  for(const part of limb.parts){ctx.save();ctx.transform(...compose(pose.root,part.matrix));ctx.clip(path(part.path));ctx.drawImage(image,0,0);ctx.restore();}
  ctx.restore();
 }
 ctx.save();ctx.transform(...compose(pose.root,pose.upper));ctx.clip(path(pose.viewData.upper));ctx.drawImage(image,0,0);ctx.restore();
 drawIdentity(ctx,pose,options.sourceAgent);ctx.restore();return pose;
}
