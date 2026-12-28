// World units are the 58 metre survey step. The strategic map is only a chart.
import {originalWorldHeight} from "../tactical/terrain-world.mjs";
import {landSurface} from "./landscape.mjs";
import {digest} from "./frontier-map.mjs";
import {survey} from "./survey.mjs";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
export const project=(p,x,z)=>[p.x-p.s*x-p.c*z,p.z+p.c*x-p.s*z];
export const local=(p,x,z)=>[-p.s*(x-p.x)+p.c*(z-p.z),-p.c*(x-p.x)-p.s*(z-p.z)];
export function startAt(site){
 const [x,z]=project(site,0,5.5);
 return {x,z,yaw:Math.atan2(site.c,-site.s),pitch:.54,distance:6.9,travel:0};
}
function trace(roads,points,width){
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[x,z]=points[i],u=x-a,v=z-b;
  if(u*u+v*v>1e-9)roads.push({a,b,u,v,width,inv:1/(u*u+v*v)});
 }
}
function chartSite(map,land,roads){
 const i=Number(land.key.split('/')[1]),p=map.sites[i];
 const site={i,x:land.cx/58,z:land.cz/58,base:land.origin/58*.61,c:land.c,s:land.s,name:p.name,land};
 const features=land.cells.filter(v=>v.type!=="field");
 const {chart}=survey({request:{map,battle:{target:i,land,features}}});
 const road=chart.routes[0]??[[0,6],[0,-6]];
 site.ends=[road[0],road.at(-1)].map(v=>project(site,...v));
 for(const line of chart.routes)trace(roads,line.map(v=>project(site,...v)),.43);
 site.pads=chart.settlements.map(p=>{
  const [x,z]=project(site,p.x,p.z);
  return {...p,x,z,y:site.base+landSurface(land,p.x,p.z)-.26};
 });
 return site;
}
function atlas({request,profile}){
 if(profile.revision!==1||profile.size!==16||profile.steps!==48||profile.radius!==2||
 ![profile.walk,profile.gallop,profile.contact].every(x=>Number.isFinite(x)&&x>0&&x<14))throw Error("Invalid riding profile");
 const {map,lands}=request;
 const roads=[],sites=lands.map(land=>chartSite(map,land,roads));
 if(!sites.length)throw Error("No riding ground");
 return {world:{profile,sites,roads,biome:map.biome,seed:map.id,key:"story/"+map.id}};
}
export function patchAt(world,tx,tz){
 const {profile,biome,seed}=world,{size}=profile;
 const x=tx*size,z=tz*size,lo=x-2,hi=x+size+2,bottom=z-2,top=z+size+2;
 const sites=world.sites.filter(s=>s.x>=lo-14&&s.x<=hi+14&&s.z>=bottom-14&&s.z<=top+14);
 const roads=world.roads.filter(({a,b,u,v})=>Math.min(a,a+u)<hi&&Math.max(a,a+u)>lo&&Math.min(b,b+v)<top&&Math.max(b,b+v)>bottom);
 return {x,z,tx,tz,sites,roads,biome,seed,profile};
}
function footpath(roads,x,z){
 let d=1e4;
 for(const {a,b,u,v,inv,width} of roads){
  const dx=x-a,dz=z-b,t=clamp((dx*u+dz*v)*inv,0,1);
  const r=((dx-u*t)**2+(dz-v*t)**2)/(width*width);
  d=Math.min(d,r);
 }
 return 1-smooth((d-.36)/1.32);
}
export function sampleHeight(p,x,z){
 let y=originalWorldHeight(x*58,z*58)/58*.61;
 for(const s of p.sites){
  const d=Math.hypot(x-s.x,z-s.z);
  if(d>=13)continue;
  const [a,b]=local(s,x,z);
  if(d<9.5)y=mix(y,s.base+landSurface(s.land,a,b)-.26,smooth((9.5-d)/2.45));
  for(const pad of s.pads){
   const gap=Math.hypot(x-pad.x,z-pad.z);
   if(gap<pad.r+.68)y=mix(y,pad.y,smooth((pad.r+.68-gap)/.68));
  }
 }
 return y;
}
// Sample a one-vertex apron using global lattice coordinates. Both sides
// compute the same derivatives, including on negative-index tile boundaries.
function terrain({patch:p}){
 const {steps:n,size}=p.profile,delta=size/n;
 const apron=[],h=[],normal=[],trail=[];
 for(let j=-1;j<=n+1;j++)for(let i=-1;i<=n+1;i++)
  apron.push(sampleHeight(p,(p.tx*n+i)*delta,(p.tz*n+j)*delta));
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const k=(j+1)*(n+3)+i+1;
  const dx=apron[k-1]-apron[k+1],dz=apron[k-n-3]-apron[k+n+3],dy=delta*2;
  const length=Math.hypot(dx,dy,dz);
  normal.push(dx/length,dy/length,dz/length);
  h.push(apron[k]);trail.push(footpath(p.roads,(p.tx*n+i)*delta,(p.tz*n+j)*delta));
 }
 if(!h.every(Number.isFinite))throw Error("Missing terrain sample");
 return {mesh:{n,delta,x:p.x,z:p.z,h,normal,trail}};
}
export function ground(mesh,x,z){
 const {n,h,delta}=mesh;
 const u=clamp((x-mesh.x)/delta,0,n),v=clamp((z-mesh.z)/delta,0,n);
 const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v)),k=j*(n+1)+i,a=u-i,b=v-j;
 return a+b<=1?h[k]*(1-a-b)+h[k+1]*a+h[k+n+1]*b:
   h[k+n+2]*(a+b-1)+h[k+1]*(1-b)+h[k+n+1]*(1-a);
}
function wayside({patch:p,mesh}){
 const places=[],size=p.profile.size;
 const inside=(x,z)=>x>=p.x&&x<p.x+size&&z>=p.z&&z<p.z+size;
 const put=(model,x,z,scale,yaw,r,extra={})=>{
 if(inside(x,z))places.push({model,x,z,scale,yaw,y:ground(mesh,x,z),r,...extra});
 };
 const tree=p.biome==="pine"||p.biome==="alpine"?"pine":"cypress";
 for(const s of p.sites){
  const rotation=Math.atan2(-s.c,-s.s);
  for(const a of s.pads)put(a.model,a.x,a.z,a.scale,a.yaw+rotation,a.r*.74);
  for(const a of s.land.cells){
    const [x,z]=project(s,a.x,a.z);
    if(a.type==="rock")put("rock",x,z,.94,rotation,.45);
    if(a.type==="farm")put("villa",...project(s,a.x+.35,a.z-.41),.315,rotation+.22,.28);
    if(a.type==="wood")for(const i of [-1,0,1])put(tree,...project(s,a.x+i*.32,a.z-.65+Math.abs(i)*.1),.4,rotation+i,.12);
    if(a.type==="bridge")put("bridge",x,z,.942,rotation,0);
  }
  put("enemy",...project(s,1.18,-1.4),.65,rotation,0,{flag:s.i});
 }
 let state=digest(p.seed,p.tx,p.tz,"trees");
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 for(let r=0;r<68;r++){
  const x=p.x+rand()*size,z=p.z+rand()*size;
  if(footpath(p.roads,x,z)>.01||p.sites.some(a=>Math.hypot(x-a.x,z-a.z)<8.2||
    a.pads.some(b=>Math.hypot(x-b.x,z-b.z)<b.r+.6)))continue;
  const oak=Math.sin(x*.42-z*.18)+Math.cos(z*.49);
  const wet=p.biome==="desert"?-.9:oak;
  if(wet<-.1&&rand()<.74)continue;
  const model=rand()<.16?"rock":rand()<.68?tree:"oak";
  put(model,x,z,model==="rock"?.22+rand()*.44:.36+rand()*.58,rand()*6.28,model==="rock"?.21:.11,{tier:0});
 }
 return {places};
}
export const rideOps=[
 ["ridingGround",{request:"object",profile:"object"},{world:"object"},atlas],
 ["unbroken",{patch:"object"},{mesh:"object"},terrain],
 ["wayside",{patch:"object",mesh:"object"},{places:"array"},wayside],
].map(([name,inputs,outputs,execute])=>({id:"rome."+name,version:"1",pure:true,inputs,outputs,execute}));
