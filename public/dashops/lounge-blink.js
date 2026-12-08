// Canvas2D eyelight animation. The reference stays untouched; only the light
// extracted from its measured eye regions is briefly contracted and dimmed.
const caches = new WeakMap();
const STEPS = 24;
const clamp = value => Math.max(0,Math.min(1,value));
const smooth = (a,b,value) => { const t=clamp((value-a)/(b-a)); return t*t*(3-2*t); };

function seedFor(id) {
 let seed=2166136261;
 for(const char of String(id))seed=Math.imul(seed^char.charCodeAt(0),16777619);
 return seed>>>0;
}
function pulse(t) {
 if(t<0||t>=.245)return 0;
 if(t<.075)return smooth(0,.075,t);
 if(t<.112)return 1;
 return 1-smooth(.112,.245,t);
}

export function loungeBlinkAmount(time,id,reducedMotion=false) {
 if(reducedMotion||!Number.isFinite(time)||time<0)return 0;
 const seed=seedFor(id),period=4.35+(seed%2251)/1000;
 const clock=time+.7+((seed>>>7)%3100)/1000;
 const cycle=Math.floor(clock/period),within=clock-cycle*period;
 return Math.max(pulse(within),(cycle+seed%11)%7===3?pulse(within-.36):0);
}

// Unlike the WebGL shader, these channels are sRGB byte values. The low cyan
// threshold includes the dim halo so closing never leaves a hollow eye ring.
function cyanLight(r,g,b) {
 return smooth(1.5,8,Math.min(g,b)-r)*smooth(6,24,Math.max(g,b));
}
function makeCanvas(width,height) {
 const canvas=typeof OffscreenCanvas==='function'
  ?new OffscreenCanvas(width,height):document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 return canvas;
}
function darkSamples(data,width,height,eye) {
 const [cx,cy,rx,ry]=eye,samples=[];
 for(const radius of [1.75,2.1])for(let i=0;i<20;i++) {
  const angle=i*Math.PI/10;
  const x=Math.round(cx+Math.cos(angle)*rx*radius);
  const y=Math.round(cy+Math.sin(angle)*ry*radius);
  if(x<1||x>=width-1||y<1||y>=height-1)continue;
  const index=(y*width+x)*4,r=data[index],g=data[index+1],b=data[index+2];
  if(cyanLight(r,g,b)>.12||Math.max(r,g,b)>145)continue;
  samples.push([x,y,r,g,b]);
 }
 // Visor measurements always contain dark areas. This fallback also handles
 // incomplete/synthetic descriptors without introducing a new eye color.
 if(!samples.length) {
  let darkest=Infinity,sample=[0,0,0,0,0];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
   const i=(y*width+x)*4,sum=data[i]+data[i+1]+data[i+2];
   if(sum<darkest){darkest=sum;sample=[x,y,data[i],data[i+1],data[i+2]];}
  }
  samples.push(sample);
 }
 return samples;
}
function sampleBackground(samples,x,y) {
 let weight=0,r=0,g=0,b=0;
 for(const [sx,sy,sr,sg,sb]of samples) {
  const w=1/(4+(sx-x)**2+(sy-y)**2);weight+=w;r+=sr*w;g+=sg*w;b+=sb*w;
 }
 return [r/weight,g/weight,b/weight];
}

/** Pure pixel preparation, also used by tests. Coordinates are visor-local. */
export function prepareLoungeBlinkPixels(imageData,eyes) {
 const {width,height,data}=imageData;
 const original=new Uint8ClampedArray(data),base=new Float32Array(width*height*3);
 for(let p=0;p<width*height;p++)for(let c=0;c<3;c++)base[p*3+c]=original[p*4+c];
 const lights=[];
 for(const eye of eyes) {
  const [cx,cy,rx,ry]=eye,delta=new Float32Array(width*height*3);
  const samples=darkSamples(original,width,height,eye);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
   const distance=Math.hypot((x-cx)/rx,(y-cy)/ry);
   const region=1-smooth(1.12,1.55,distance);
   if(region===0)continue;
   const p=y*width+x,i=p*4;
   const amount=cyanLight(original[i],original[i+1],original[i+2])*region;
   if(amount===0)continue;
   const background=sampleBackground(samples,x,y);
   for(let c=0;c<3;c++) {
    const removed=(original[i+c]-background[c])*amount;
    delta[p*3+c]=removed;base[p*3+c]-=removed;
   }
  }
  lights.push({eye,delta});
 }
 return {width,height,original,base,lights};
}
function sampleLight(delta,width,height,x,y,channel) {
 if(x<0||y<0||x>width-1||y>height-1)return 0;
 const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(x0+1,width-1),y1=Math.min(y0+1,height-1);
 const fx=x-x0,fy=y-y0;
 const top=delta[(y0*width+x0)*3+channel]*(1-fx)+delta[(y0*width+x1)*3+channel]*fx;
 const bottom=delta[(y1*width+x0)*3+channel]*(1-fx)+delta[(y1*width+x1)*3+channel]*fx;
 return top*(1-fy)+bottom*fy;
}

/** Transparent everywhere except where the original eyelight changes. */
export function renderLoungeBlinkPixels(prepared,amount) {
 const {width,height,original,base,lights}=prepared;
 const frame=new Uint8ClampedArray(width*height*4);
 amount=Number.isFinite(amount)?clamp(amount):0;
 if(amount===0)return frame;
 // Keep the extracted LED arc readable as a fine cyan trace at full closure.
 // The shape still comes entirely from the reference; no line is fabricated.
 const strength=smooth(0,.12,amount),opening=1-.88*amount,brightness=1-.58*amount;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
  const p=y*width+x,i=p*4;
  let changed=false;
  for(let c=0;c<3;c++) {
   let value=base[p*3+c];
   for(const {eye,delta}of lights) {
    // Retain the original smiling arc and its LED dots. Only its vertical
    // extent and intensity change; no replacement curve is drawn.
    const anchor=eye[1]+eye[3]*.38;
    value+=sampleLight(delta,width,height,x,(y-anchor)/opening+anchor,c)*brightness;
   }
   const result=Math.max(0,Math.min(255,Math.round(original[i+c]+(value-original[i+c])*strength)));
   frame[i+c]=result;
   if(result!==original[i+c])changed=true;
  }
  frame[i+3]=changed?255:0;
 }
 return frame;
}

function getPrepared(image,descriptor) {
 let entries=caches.get(image);
 if(!entries){entries=new Map();caches.set(image,entries);}
 const key=descriptor.id+':'+descriptor.visor.join(',')+':'+descriptor.eyes.flat().join(',');
 let prepared=entries.get(key);
 if(prepared)return prepared;
 const [vx,vy,vw,vh]=descriptor.visor;
 const x=Math.floor(vx),y=Math.floor(vy),width=Math.ceil(vx+vw)-x,height=Math.ceil(vy+vh)-y;
 const source=makeCanvas(width,height),sourceContext=source.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});
 sourceContext.drawImage(image,x,y,width,height,0,0,width,height);
 const pixels=sourceContext.getImageData(0,0,width,height);
 const eyes=descriptor.eyes.map(([cx,cy,rx,ry])=>[cx-x,cy-y,rx,ry]);
 prepared={x,y,width,height,pixels:prepareLoungeBlinkPixels(pixels,eyes),frames:new Map()};
 entries.set(key,prepared);return prepared;
}

/** Draw in original lounge image coordinates, after drawing the reference.
 * The caller's transform applies naturally. Pausing time freezes the blink;
 * reduced motion and fully open eyes perform no Canvas calls whatsoever.
 */
export function drawLoungeBlink(ctx,image,descriptor,time,{reducedMotion=false}={}) {
 const amount=loungeBlinkAmount(time,descriptor.id,reducedMotion);
 const step=Math.round(amount*STEPS);
 if(step===0||!descriptor.eyes?.length||!descriptor.visor)return 0;
 const prepared=getPrepared(image,descriptor);
 let frame=prepared.frames.get(step);
 if(!frame) {
  frame=makeCanvas(prepared.width,prepared.height);
  const context=frame.getContext('2d',{colorSpace:'srgb'});
  const imageData=context.createImageData(prepared.width,prepared.height);
  imageData.data.set(renderLoungeBlinkPixels(prepared.pixels,step/STEPS));
  context.putImageData(imageData,0,0);prepared.frames.set(step,frame);
 }
 ctx.save();ctx.globalCompositeOperation='source-over';
 ctx.drawImage(frame,prepared.x,prepared.y);ctx.restore();
 return step/STEPS;
}
