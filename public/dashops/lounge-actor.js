import {LOUNGE_BY_ID} from './lounge-map.js';

// Camera-plane articulation of the supplied artwork. Every visible pixel comes
// from the selected agent's own seat, including their face, badge and tablet.
// Parts overlap at the photographed joints; no mesh spans the space between legs.
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const fraction=n=>n-Math.floor(n);
const finite=(n,f=0)=>Number.isFinite(n)?n:f;
const TAU=Math.PI*2;
export const LOUNGE_STRIDE_RATIO=.30;
const descriptorCache=new WeakMap(),pathCache=new Map();
const translate=(x,y)=>[1,0,0,1,x,y];

function point(matrix,p){return [matrix[0]*p[0]+matrix[2]*p[1]+matrix[4],matrix[1]*p[0]+matrix[3]*p[1]+matrix[5]];}
function compose(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
function turn(angle,pivot,dx=0,dy=0){const c=Math.cos(angle),s=Math.sin(angle);return [c,s,-s,c,pivot[0]-c*pivot[0]+s*pivot[1]+dx,pivot[1]-s*pivot[0]-c*pivot[1]+dy];}

// Map a photographed limb segment onto its two destination joints. Width stays
// constant. The modest axial change is the seated thigh opening as it rises.
function bone(a,b,c,d){
 const vx=b[0]-a[0],vy=b[1]-a[1],length=Math.hypot(vx,vy)||1;
 const ux=vx/length,uy=vy/length,dx=d[0]-c[0],dy=d[1]-c[1];
 const target=Math.hypot(dx,dy)||1,tx=dx/target,ty=dy/target,stretch=target/length;
 const m=[tx*stretch*ux+ty*uy,ty*stretch*ux-tx*uy,tx*stretch*uy-ty*ux,ty*stretch*uy+tx*ux,0,0];
 m[4]=c[0]-m[0]*a[0]-m[2]*a[1];m[5]=c[1]-m[1]*a[0]-m[3]*a[1];return m;
}

export function loungeActorMetrics(sourceAgent=LOUNGE_BY_ID.get('joe')){
 if(!sourceAgent?.head||!sourceAgent?.tablet||!sourceAgent?.feet)throw Error('O ator precisa de cabeça, tablet e pés da própria referência.');
 if(descriptorCache.has(sourceAgent))return descriptorCache.get(sourceAgent);
 const [hx,hy,hw,hh]=sourceAgent.head,cx=hx+hw/2,feet=sourceAgent.feet;
 const tablet=sourceAgent.tablet,left=Math.min(...tablet.map(p=>p[0])),right=Math.max(...tablet.map(p=>p[0]));
 const top=Math.min(...tablet.map(p=>p[1])),bottom=Math.max(...tablet.map(p=>p[1]));
 const neck=hy+hh-3,span=Math.max(18,feet[1]-bottom),sourceHeight=feet[1]-hy;
 const riseLift=Math.min(sourceHeight*.067,span*.28),center=[cx,bottom+span*.10];

 // These contour ratios follow the actual broad jaw, separate ear housings,
 // shoulder caps and finger silhouettes of the small frontal reference robot.
 // The former oval tapered the jaw too early and the old arm bounds cut fingers.
 const X=n=>hx+hw*n,Y=n=>hy+hh*n;
 const headPath=`M ${X(.3375)},${Y(.025)} C ${X(.45)},${Y(-.005)} ${X(.55)},${Y(-.005)} ${X(.65)},${Y(.035)} C ${X(.78)},${Y(.075)} ${X(.895)},${Y(.17)} ${X(.935)},${Y(.30)} L ${X(.972)},${Y(.40)} C ${X(1.01)},${Y(.49)} ${X(.99)},${Y(.65)} ${X(.965)},${Y(.72)} L ${X(.91)},${Y(.85)} C ${X(.865)},${Y(.95)} ${X(.74)},${Y(1.015)} ${X(.61)},${Y(1.02)} L ${X(.345)},${Y(1.02)} C ${X(.20)},${Y(1.01)} ${X(.10)},${Y(.95)} ${X(.055)},${Y(.85)} L ${X(.005)},${Y(.71)} C ${X(-.03)},${Y(.61)} ${X(-.03)},${Y(.49)} ${X(.005)},${Y(.40)} L ${X(.055)},${Y(.30)} C ${X(.10)},${Y(.17)} ${X(.225)},${Y(.065)} ${X(.3375)},${Y(.025)} Z`;
 const chest=(left+right)/2;
 const body=`M ${cx-hw*.11},${neck-1} L ${cx+hw*.11},${neck-1} L ${cx+hw*.135},${neck+5} C ${chest+hw*.23},${neck+3} ${chest+hw*.34},${neck+7} ${right+hw*.015},${top-3} L ${right+hw*.075},${top+3} C ${right+hw*.18},${top+7} ${right+hw*.20},${top+13} ${right+hw*.16},${bottom-10} C ${right+hw*.15},${bottom-5} ${right+hw*.075},${bottom-2} ${right+hw*.01},${bottom-2} L ${right-hw*.025},${bottom+1} C ${chest+hw*.19},${bottom+span*.13} ${chest+hw*.10},${bottom+span*.16} ${chest},${bottom+span*.16} C ${chest-hw*.10},${bottom+span*.16} ${chest-hw*.19},${bottom+span*.13} ${left+hw*.025},${bottom+1} L ${left-hw*.075},${bottom-2} C ${left-hw*.17},${bottom-5} ${left-hw*.205},${bottom-10} ${left-hw*.20},${top+12} C ${left-hw*.20},${top+7} ${left-hw*.13},${top+3} ${left-hw*.075},${top-2} C ${left-hw*.025},${neck+8} ${chest-hw*.25},${neck+3} ${cx-hw*.135},${neck+5} Z`;
 const legs=[-1,1].map(sign=>{
  const hip=[feet[0]+sign*hw*.22,bottom+span*.035],knee=[feet[0]+sign*hw*.25,bottom+span*.20],ankle=[feet[0]+sign*hw*.27,bottom+span*.61];
  const upperWidth=hw*.122,lowerWidth=hw*.128,bootWidth=hw*.14;
  const thigh=`M ${hip[0]-upperWidth},${hip[1]-span*.08} Q ${hip[0]},${hip[1]-span*.13} ${hip[0]+upperWidth},${hip[1]-span*.08} L ${knee[0]+upperWidth},${knee[1]+span*.12} Q ${knee[0]},${knee[1]+span*.18} ${knee[0]-upperWidth},${knee[1]+span*.12} Z`;
  const shin=`M ${knee[0]-lowerWidth},${knee[1]-span*.05} Q ${knee[0]},${knee[1]-span*.11} ${knee[0]+lowerWidth},${knee[1]-span*.05} L ${ankle[0]+lowerWidth},${ankle[1]+span*.12} Q ${ankle[0]},${ankle[1]+span*.18} ${ankle[0]-lowerWidth},${ankle[1]+span*.12} Z`;
  const footX=ankle[0]+sign*hw*.012;
  const boot=`M ${ankle[0]-lowerWidth*.80},${ankle[1]-span*.06} Q ${ankle[0]},${ankle[1]-span*.13} ${ankle[0]+lowerWidth*.80},${ankle[1]-span*.06} L ${footX+bootWidth},${feet[1]-span*.13} Q ${footX+bootWidth},${feet[1]-span*.045} ${footX+bootWidth*.82},${feet[1]-span*.035} L ${footX-bootWidth*.82},${feet[1]-span*.035} Q ${footX-bootWidth},${feet[1]-span*.045} ${footX-bootWidth},${feet[1]-span*.13} Z`;
  return {hip,knee,ankle,thigh,shin,boot,footX};
 });
 const data={sourceAgent,head:headPath,body,legs,center,feet:feet.slice(),sourceHeight,riseLift,standingHeight:sourceHeight+riseLift,span,headWidth:hw};
 descriptorCache.set(sourceAgent,data);return data;
}

/** Source-space SVG mask for revealing the same seat's cleanplate. */
export function robotMaskPath(sourceAgent){
 const d=loungeActorMetrics(sourceAgent);return [d.head,d.body,...d.legs.flatMap(l=>[l.thigh,l.shin,l.boot])].join(' ');
}

export function loungeFootCycle(phase){
 const p=fraction(finite(phase)),stance=.60;
 if(p<stance)return {along:.3-p,lift:0,contact:true};
 const u=(p-stance)/(1-stance),u2=u*u,u3=u2*u;
 return {along:-.3+.6*(3*u2-2*u3)-.4*(2*u3-3*u2+u),lift:Math.sin(Math.PI*u)**2,contact:false};
}

/** Pure pose. phase is a continuous count of full left/right gait cycles. */
export function loungeActorPose(options={}){
 const sourceAgent=options.sourceAgent||LOUNGE_BY_ID.get(options.agentId)||LOUNGE_BY_ID.get('joe'),d=loungeActorMetrics(sourceAgent);
 const rise=smooth(finite(options.rise,1));
 const progress=options.phaseProgress;
 const envelope=Number.isFinite(progress)?smooth(progress/.10)*smooth((1-progress)/.10):1;
 const moving=clamp(options.moving===true?1:finite(options.moving))*smooth((rise-.35)/.65)*envelope;
 const phase=finite(options.phase),height=Math.max(1,finite(options.height,d.standingHeight)),scale=height/d.standingHeight;
 const directionLength=Math.hypot(finite(options.directionX,1),finite(options.directionY));
 const direction=directionLength?[finite(options.directionX,1)/directionLength,finite(options.directionY)/directionLength]:[1,0];
 const wave=Math.sin(TAU*phase),bob=-(Math.sin(TAU*2*phase)**2)*d.sourceHeight*.006*moving;
 const upper=turn(-.012*wave*moving,d.center,d.headWidth*.007*wave*moving,-d.riseLift*rise+bob);
 const feet=d.legs.map((leg,index)=>{
  const cycle=loungeFootCycle(phase+index*.5),along=cycle.along*d.standingHeight*LOUNGE_STRIDE_RATIO*moving;
  return {x:direction[0]*along,y:direction[1]*along-cycle.lift*d.sourceHeight*.017*moving,lift:cycle.lift*d.sourceHeight*.017*moving,contact:cycle.contact};
 });
 const parts=[];
 d.legs.forEach((leg,index)=>{
  const hip=point(upper,leg.hip),offset=feet[index],ankle=[leg.ankle[0]+offset.x,leg.ankle[1]+offset.y];
  const knee=[leg.knee[0]+offset.x*.38,leg.knee[1]-d.riseLift*rise*.42+offset.y*.40];
  parts.push({id:index?'right-thigh':'left-thigh',path:leg.thigh,matrix:bone(leg.hip,leg.knee,hip,knee)});
  parts.push({id:index?'right-shin':'left-shin',path:leg.shin,matrix:bone(leg.knee,leg.ankle,knee,ankle)});
 });
 parts.push({id:'upper',path:d.head+' '+d.body,matrix:upper});
 d.legs.forEach((leg,index)=>parts.push({id:index?'right-boot':'left-boot',path:leg.boot,matrix:translate(feet[index].x,feet[index].y)}));
 const root=[scale,0,0,scale,finite(options.x,d.feet[0])-d.feet[0]*scale,finite(options.y,d.feet[1])-d.feet[1]*scale];
 return {sourceAgent,rise,moving,phase,scale,height,root,parts,feet,metrics:d,opacity:clamp(finite(options.opacity,1))};
}

function clipPath(path){if(!pathCache.has(path))pathCache.set(path,new Path2D(path));return pathCache.get(path);}

/** Draw into the caller's scenic-plate coordinate system. The source image is
 * read only. A caller's pause freezes phase; reduced motion should set moving=0.
 */
export function drawLoungeActor(ctx,image,options={}){
 const pose=loungeActorPose(options);if(pose.opacity<=0)return pose;
 ctx.save();ctx.globalAlpha*=pose.opacity;
 for(const part of pose.parts){
  ctx.save();ctx.transform(...compose(pose.root,part.matrix));
  ctx.clip(clipPath(part.path));ctx.drawImage(image,0,0);ctx.restore();
 }
 ctx.restore();return pose;
}

export const transformLoungePoint=point;
