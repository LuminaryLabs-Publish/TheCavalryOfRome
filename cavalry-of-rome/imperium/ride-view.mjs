import * as T from "../vendor/graphics.mjs";
import {populate} from "./battalions.mjs";
import {climates} from "./atelier.mjs";
import {patchAt,startAt,ground} from "./riding.mjs";
import {route} from "./war.mjs";

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const radians=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
const spacing=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function tileGeometry(data,biome){
 const {x,z,h,n,normal,trail,delta}=data,w=n+1;
 const [leaf,straw,cliff]=climates[biome].map(c=>new T.Color(c));
 const earth=new T.Color(biome==="desert"?"#b37c50":"#dbba80"),stone=new T.Color("#f1eddd");
 const geo=new T.BufferGeometry(),pos=[],indices=[],rgb=[],uv=[];
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const k=i+j*w,a=x+i*delta,b=z+j*delta,y=h[k],slope=normal[3*k+1];
   pos.push(i*delta,y,j*delta);uv.push(i/n,j/n);
   const grain=.14*Math.sin(a*1.25+b*.54)+.05*Math.cos(b*3.85+a*3.7);
   const tint=leaf.clone().lerp(straw,clamp(.47+.25*Math.cos(a*.49-b*.34)+grain,.03,.98))
    .lerp(cliff,clamp((.96-slope)*3.1,0,.86));
   if(biome==="alpine")tint.lerp(stone,clamp((y+1.15)*.24+grain,.03,.78));
   tint.lerp(earth,trail[k]*.94).multiplyScalar(1+grain*.2);
   rgb.push(tint.r,tint.g,tint.b);
   if(i<n&&j<n)indices.push(k,k+w,k+1,k+1,k+w,k+w+1);
 }
 for(const [name,a,stride] of [["position",pos,3],["normal",normal,3],["color",rgb,3],["uv",uv,2]])
   geo.setAttribute(name,new T.Float32BufferAttribute(a,stride));
 geo.setIndex(indices);
 return geo;
}
function pageKey(tx,tz){return tx+","+tz}
export async function createRide({game,map,rig,surface,models,book,renderer,canvas,holder,clear,settings,sound,state,storage,exit}){
 const world=await game.ridingGround(),cfg=world.profile;
 const origin=world.sites.find(s=>s.i===state.target)||world.sites[0];
 const slot="rome.ride.1",p=startAt(origin);
 let course=origin,heading=Math.PI-p.yaw;
 try{
  const data=JSON.parse(storage?.getItem(slot));
  if(data?.key===world.key&&data.revision===cfg.revision&&
   ["x","z","yaw","distance","pitch","travel"].every(k=>Number.isFinite(data[k])&&Math.abs(data[k])<1e8)){
    for(const k of Object.keys(p))p[k]=data[k];
    p.distance=clamp(p.distance,3.6,14);p.pitch=clamp(p.pitch,.26,1.24);heading=Math.PI-p.yaw;
  }
 }catch{}
 let open=true,active="",previous=0,traffic=null,lastDraw=0,lastSound=0,stamp=0,stale=true,loading=false,rebuilt=0;
 const scene=new T.Scene(),view=new T.PerspectiveCamera(49,1,.046,65);
 scene.fog=new T.Fog(rig.fogTint,10,30);scene.background=new T.Color(rig.fogTint);
 const sky=new T.HemisphereLight(),sun=new T.DirectionalLight(),rim=new T.DirectionalLight();
 scene.add(sun,sky,rim,sun.target);
 for(const l of rig.lights){
  const light={sky,sun,rim}[l.id];
  light.color.set(l.color);light.intensity=l.intensity;
  if(l.position)light.position.set(...l.position);
  if(l.metadata.ground)light.groundColor.set(l.metadata.ground);
 }
 const day=sun.position.clone().normalize().multiplyScalar(22);
 sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:55});
 sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.0005;sun.shadow.normalBias=.017;
 sun.shadow.autoUpdate=false;
 const pages=new Map(),terrain=new T.Group(),props=new T.Group(),company=new T.Group();
 scene.add(terrain,props,company);
 const soil=surface(rig.materials.soil,{vertexColors:true});
 const pen=T.uniform(.95);
 const part=(group,values,hero=false)=>populate(group,models,values,surface,rig,{region:map.id,book,pen,hero,quality:hero?2:1});
 const ix=v=>Math.floor(v/cfg.size),at=(x,z)=>pages.get(pageKey(ix(x),ix(z)));
 const height=(x,z)=>{const tile=at(x,z);return tile?ground(tile.mesh,x,z):null};
 let pending=[],desired=new Set();
 function arrange(){
  const cx=ix(p.x),cz=ix(p.z),key=pageKey(cx,cz);
  if(key===active)return;
  active=key;desired=new Set();pending=[];
  for(let j=-cfg.radius;j<=cfg.radius;j++)for(let i=-cfg.radius;i<=cfg.radius;i++){
   const tx=cx+i,tz=cz+j,k=pageKey(tx,tz);
   desired.add(k);if(!pages.has(k))pending.push({tx,tz,k,rank:i*i+j*j});
  }
  pending.sort((a,b)=>a.rank-b.rank);
  for(const [k,t] of pages)if(!desired.has(k)){
    terrain.remove(t.node);t.node.geometry.dispose();pages.delete(k);
  }
 }
 async function fill(){
  if(!pending.length||loading||!open)return;
  loading=true;
  try{
   const {tx,tz,k}=pending.shift();
   const patch=patchAt(world,tx,tz);
   const {mesh,places}=await game.rangeTile(patch);
   if(!open||!desired.has(k))return;
   const node=new T.Mesh(tileGeometry(mesh,world.biome),soil);
   node.position.set(mesh.x,0,mesh.z);node.receiveShadow=true;
   terrain.add(node);pages.set(k,{node,mesh,places});
   rebuilt++;stale=true;
   if(!pending.length)plant();
  }finally{loading=false}
 }
 function plant(){
  clear(props);
  const values=[];
  for(const {places} of pages.values())for(const v of places){
   if(Math.hypot(v.x-p.x,v.z-p.z)>32)continue;
   values.push(v.flag===undefined?v:{...v,model:state.held.includes(v.flag)?"rome":"enemy"});
  }
  traffic=part(props,values);sun.shadow.needsUpdate=true;
 }
 arrange();
 try{while(pending.length)await fill()}catch(err){clear(scene);soil.dispose();throw err}
 const unit={key:"scout",model:"attackerheavy",x:p.x,z:p.z,y:height(p.x,p.z),scale:.85,variant:0,yaw:heading,
   ride:{speed:0,travel:p.travel}};
 const guard=part(company,[unit],true);
 // Ground-conforming contact under the hooves, also available with dynamic shadows off.
 const clay=document.createElement("canvas");clay.width=clay.height=64;
 const ctx=clay.getContext("2d"),falloff=ctx.createRadialGradient(32,32,0,32,32,32);
 falloff.addColorStop(0,"rgba(30,16,15,.8)");falloff.addColorStop(.55,"rgba(50,25,15,.38)");falloff.addColorStop(1,"rgba(30,20,10,0)");
 ctx.fillStyle=falloff;ctx.fillRect(0,0,64,64);
 const contact=new T.CanvasTexture(clay),shadow=new T.Mesh(new T.PlaneGeometry(1.38,2.16,8,12).rotateX(-Math.PI/2),
 new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 scene.add(shadow);shadow.frustumCulled=false;
 const verts=shadow.geometry.attributes.position;
 function stampShadow(y){
   shadow.position.set(p.x,y,p.z);shadow.rotation.y=heading;
   const a=Math.cos(heading),b=Math.sin(heading);
   for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),z=verts.getZ(i);
    verts.setY(i,(height(p.x+a*x+b*z,p.z+a*z-b*x)??y)-y+.023);
   }
   verts.needsUpdate=true;
 }
 const ui=document.createElement("div");
 ui.id="road-view";
 ui.innerHTML=`<div class="ride-bar"><button data-return>‹ Map</button><button data-bearing title="Turn toward the waypoint"><span>↑</span><b></b><small></small></button><button data-next title="Next waypoint">Next ›</button></div>
 <div class="ride-legend">WASD or arrows to ride · Drag to look · Shift to gallop · E for orders</div>
 <div class="ride-stick" role="group" aria-label="Drag to ride"><i></i></div>
 <div class="ride-actions"><button data-run aria-pressed="false">Gallop</button><button data-order></button><button data-enter></button></div>
 <div class="ride-lens"><button aria-label="Closer" data-closer>+</button><button aria-label="Wider" data-wider>−</button></div>`;
 holder.append(ui);
 const find=q=>ui.querySelector(q);
 const held=new Set(),events=new AbortController(),listen=(el,event,fn,options={})=>el.addEventListener(event,fn,{...options,signal:events.signal});
 let stick=[0,0],fast=false,drag=null,stickID=null,near=null,dirty=true;
 const set=(selector,value)=>{const e=find(selector);if(e.textContent!==value)e.textContent=value};
 const save=()=>{try{storage?.setItem(slot,JSON.stringify({...p,key:world.key,revision:cfg.revision}))}catch{}};
 function orders(){
   near=null;
   for(const s of world.sites){
    const d=spacing(s,p);
    if(d<cfg.contact&&(!near||d<spacing(near,p)))near=s;
   }
   if(near&&near.i!==course.i&&spacing(near,p)<3.5)course=near;
   const dir=radians(Math.atan2(course.x-p.x,p.z-course.z)-p.yaw);
   find("[data-bearing] span").style.transform="rotate("+dir+"rad)";
   set("[data-bearing] b",course.name);
   set("[data-bearing] small",Math.round(spacing(course,p)*58)+" m · "+route(state,course.i));
   const eligible=near&&route(state,near.i)==="Open"&&state.supply>0&&state.roster.length>0;
   find("[data-enter]").hidden=!eligible;
   find("[data-order]").hidden=!near;
   if(near)set("[data-order]",near.name+" · Orders");
   if(eligible)set("[data-enter]","Engage · 1 day / 1 supply");
   find("[data-next]").hidden=world.sites.length<2;
 }
 const reset=()=>{held.clear();drag=null;stickID=null;stick=[0,0];find(".ride-stick i").style.transform=""};
 const steer=()=>{p.yaw=Math.atan2(course.x-p.x,p.z-course.z);stale=true};
 const zoom=f=>{p.distance=clamp(p.distance*f,3.6,14);stale=true};
 const engage=()=>{if(!find("[data-enter]").hidden&&near)exit("march",near.i)};
 const intel=()=>{if(near)exit("intel",near.i)};
 function change(){course=world.sites[(world.sites.indexOf(course)+1)%world.sites.length];steer();orders()}
 listen(find("[data-return]"),"click",()=>exit());
 listen(find("[data-enter]"),"click",engage);
 listen(find("[data-order]"),"click",intel);
 listen(find("[data-next]"),"click",change);
 listen(find("[data-bearing]"),"click",steer);
 listen(find("[data-closer]"),"click",()=>zoom(.82));
 listen(find("[data-wider]"),"click",()=>zoom(1/.82));
 listen(find("[data-run]"),"click",()=>{fast=!fast;find("[data-run]").setAttribute("aria-pressed",String(fast))});
 listen(window,"keydown",e=>{
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   const k=e.key.toLowerCase();
   if(k==="tab"||k==="enter"||k===" ")return;
   e.stopPropagation();e.preventDefault();
   held.add(k);
   if(!e.repeat){
     if(k==="escape"||k==="m")exit();
     else if(k==="e")intel();
     else if(k==="n")change();
     else if(k==="f")steer();
     else if(k==="+"||k==="=")zoom(.85);
     else if(k==="-")zoom(1.2);
   }
 },{capture:true});
 listen(window,"keyup",e=>held.delete(e.key.toLowerCase()));
 listen(window,"blur",reset);listen(window,"pagehide",save);
 listen(document,"visibilitychange",()=>{reset();save();previous=0;stale=true});
 const joystick=find(".ride-stick");
 const deflect=e=>{
  const b=joystick.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dz=e.clientY-b.top-b.height/2;
  const length=Math.max(Math.hypot(dx,dz),b.width*.37);
  stick=[dx/length,dz/length];find(".ride-stick i").style.transform="translate("+stick[0]*30+"px,"+stick[1]*30+"px)";
 };
 listen(joystick,"pointerdown",e=>{stickID=e.pointerId;joystick.setPointerCapture(stickID);deflect(e)});
 listen(joystick,"pointermove",e=>{if(e.pointerId===stickID)deflect(e)});
 listen(joystick,"lostpointercapture",()=>{stickID=null;stick=[0,0];find(".ride-stick i").style.transform=""});
 listen(canvas,"pointerdown",e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId}});
 listen(canvas,"pointermove",e=>{if(drag?.id!==e.pointerId)return;
   p.yaw=radians(p.yaw+(e.clientX-drag.x)*.006);
   p.pitch=clamp(p.pitch+(e.clientY-drag.y)*.005,.26,1.24);
   drag.x=e.clientX;drag.y=e.clientY;stale=true;
 });
 listen(canvas,"lostpointercapture",()=>drag=null);
 listen(canvas,"wheel",e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))},{passive:false});
 function blocked(x,z){
  const b=at(x,z);if(!b)return true;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const t=pages.get(pageKey(ix(x)+i,ix(z)+j));if(!t)continue;
   if(t.places.some(v=>v.r&&Math.hypot(v.x-x,v.z-z)<v.r+.08))return true;
  }
  return false;
 }
 function move(dt){
  const down=(a,b)=>Number(held.has(a)||held.has(b));
  const turn=down("l","x")-down("j","q");
  p.yaw=radians(p.yaw+turn*dt*1.9);
  const x=stick[0]+down("d","arrowright")-down("a","arrowleft"),
   z=stick[1]+down("s","arrowdown")-down("w","arrowup");
  const v=Math.hypot(x,z);
  unit.ride.speed=0;
  if(v<.05)return !!turn;
  const speed=fast||held.has("shift")?cfg.gallop:cfg.walk;
  const yaw=p.yaw+Math.atan2(x,-z);
  const dx=Math.sin(yaw),dz=-Math.cos(yaw);
  heading+=radians(Math.PI-yaw-heading)*Math.min(1,dt*15);
  let dist=0;
  for(let left=dt*speed*Math.min(1,v);left>0;left-=.085){
    const step=Math.min(left,.085);
    const a=p.x,b=p.z;
    if(!blocked(a+dx*step,b+dz*step)){p.x+=dx*step;p.z+=dz*step}
    else if(dx&&!blocked(a+dx*step,b))p.x+=dx*step;
    else if(dz&&!blocked(a,b+dz*step))p.z+=dz*step;
    dist+=Math.hypot(p.x-a,p.z-b);
  }
  p.travel+=dist;unit.ride.travel=p.travel;
  unit.ride.speed=dt?clamp(dist/dt/5,0,1):0;
  arrange();return true;
 }
 function frame(now){
  const dt=previous?Math.min(.128,Math.max(0,(now-previous)*.001)):0;
  previous=now;
  if(pending.length&&!loading)fill().catch(err=>{console.error(err);exit()});
  const moved=move(dt),w=holder.clientWidth,h=holder.clientHeight;
  if(!h||!w)return;
  if(moved)dirty=true;
  if(!moved&&!stale&&(!settings.motion||now-lastDraw<40)&&view.aspect===w/h)return;
  const y=height(p.x,p.z);
  if(y===null)return;
  lastDraw=now;stale=false;
  unit.x=p.x;unit.z=p.z;unit.y=y;unit.yaw=heading;
  stampShadow(y);guard.update(settings.motion?now:0);
  if(settings.motion)traffic?.update(now);
  if(dirty&&now-stamp>500){save();stamp=now;dirty=false}
  if(unit.ride.speed>.2&&now-lastSound>440){lastSound=now;sound.play("hoof")}
  const dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw);
  view.aspect=w/h;view.updateProjectionMatrix();
  const range=Math.cos(p.pitch)*p.distance;
  let lift=Math.sin(p.pitch)*p.distance;
  for(let k=1;k<=12;k++){
   const f=k/12;
   const g=height(p.x-dx*range*f,p.z-dz*range*f);
   if(g!==null)lift=Math.max(lift,(g-y+.23)/f);
  }
  view.position.set(p.x-dx*range,y+lift+.64,p.z-dz*range);
  view.lookAt(p.x+dx*p.distance*.16,y+.5,p.z+dz*p.distance*.16);
  sun.target.position.set(p.x,y,p.z);sun.position.copy(sun.target.position).add(day);
  if(moved||sun.shadow.needsUpdate||settings.motion){sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true}
  orders();
  renderer.render(scene,view);
 }
 orders();
 return {frame,resize(){stale=true;},stats:()=>({x:p.x,z:p.z,y:unit.y,yaw:p.yaw,pitch:p.pitch,distance:p.distance,travel:p.travel,
 tiles:pages.size,pending:pending.length,created:rebuilt,tile:active,site:near?.i,goal:course.i,region:world.key,props:traffic?.parts,ready:lastDraw>0}),
 close(){
  open=false;save();reset();events.abort();ui.remove();contact.dispose();sun.shadow.dispose();clear(scene);
 }};
}
