// The source and the order grid use different forward axes. Convert once in the survey.
import {originalWorldHeight} from '../tactical/terrain-world.mjs';
import {hexes,point} from './war.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*smooth(t);
export function original(land,x,z){
  const {cx,cz,c,s,unit}=land;
  return originalWorldHeight(cx-unit*(s*x+c*z),cz+unit*(c*x-s*z));
}
export function reliefAt(land,x,z){
  const change=(original(land,x,z)-land.origin)/land.unit;
  // Keep the original profile through the field. Compress distant extremes for the commander camera.
  const hill=change*land.gain;
  let h=0.26+2.25*Math.tanh(hill/2.25);
  if(land.wet)h=lerp(Math.abs(z)<.78?-.035:.058,h,(Math.abs(z)-.8)/1.7);
  return h;
}
export function landSurface(land,x,z){
  // Small stone plinths support tactical figures. The spaces between them follow the hillside.
  let y=reliefAt(land,x,z);
  const r=Math.round(-z/1.5),q=Math.round(x/Math.sqrt(3)-r/2);
  const cell=land.cells[land.index[(r+4)*9+q+4]];
  if(cell && cell.r===r && cell.q===q && cell.type!=='river'){
    const d=Math.hypot(x-cell.x,z-cell.z);
    if(d<.862)y=lerp(cell.h,y,(d-.50)/.362);
  }
  return y;
}
function sample({request,tibur}){
  const {chapter,target,features}=request;
  if(chapter!==0||target!==1)return {land:{enabled:false}};
  const {x:cx,z:cz,bearing,road}=tibur;
  const land={enabled:true,revision:1,key:chapter+'/'+target,cx,cz,c:Math.cos(bearing),
    s:Math.sin(bearing),unit:58,gain:.68,origin:originalWorldHeight(cx,cz),
    wet:features.some(f=>f.type==='river'),road,cells:[],index:Array(81).fill(-1)};
  for(const {q,r} of hexes(4)){
    const [x,z]=point({q,r}),base=original(land,x,z);
    const type=features.find(f=>f.q===q&&f.r===r)?.type||'field';
    const h=type==='bridge'?.058:reliefAt(land,x,z);
    land.index[(r+4)*9+q+4]=land.cells.length;
    land.cells.push({q,r,x,z,h,base,type});
  }
  return {land};
}
export const landscapeOp={id:'rome.original',version:'1',pure:true,inputs:{request:'object',tibur:'object'},outputs:{land:'object'},execute:sample};
