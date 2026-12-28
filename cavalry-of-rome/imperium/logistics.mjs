// The encounter graph and the after-action record have no external writes.
// They run in the same candidate transaction as the card engine.
const offsets=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
export function connect({request:{land}}){
 const cells=land.cells, edges=[], queue=[], reachable=new Set();
 const blocked=c=>!c||c.type==="river"||c.type==="rock";
 for (const c of cells){
   const links=[];
   if(!blocked(c)){
     for(const [a,b] of offsets){
       const q=c.q+a,r=c.r+b;
       if(Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))>4)continue;
       const k=land.index[(r+4)*9+q+4], other=cells[k];
       if(!blocked(other))links.push(k);
     }
     if(c.r===-4)queue.push(edges.length);
   }
   edges.push(links);
 }
 while(queue.length){
   const k=queue.pop();
   if(reachable.has(k))continue;
   reachable.add(k);queue.push(...edges[k]);
 }
 if(![...reachable].some(k=>cells[k].r===4))throw Error("No road through the battlefield");
 const spans=cells.filter(c=>c.type==="bridge").length;
 if(land.wet&&!spans)throw Error("Missing crossing");
 const ranks=[-1,0,1].map(side=>{
   const flank=cells.filter(c=>Math.sign(c.x)===side);
   return Math.round(100*flank.reduce((n,c)=>n+c.h,0)/flank.length)/100;
 });
 return {route:{spans,ranks,reachable:reachable.size}};
}
export function record({request:{history,report,army,survivors,key,world}}){
 const last=history?.entries?.at(-1);
 if(last?.key===key)return {history};
 const entries=history?.entries?.slice(-31)??[];
 const fallen=army.filter(u=>!survivors.some(v=>v.id===u.id)).map(u=>u.id);
 entries.push({key,world,site:report.target,chapter:report.chapter,day:report.day,
   victory:report.win,fallen,rounds:report.rounds,escort:!!report.orderEarned});
 return {history:{version:1,total:(history?.total??0)+1,entries}};
}
export const logisticsOps=[['connect',connect,'route'],['record',record,'history']].map(([id,execute,out])=>({
 id:'rome.'+id,version:'1',pure:true,inputs:{request:'object'},outputs:{[out]:'object'},execute
}));
export function validHistory(h){
 return !h || (h.version===1 && Number.isSafeInteger(h.total)&&Array.isArray(h.entries)&&h.total>=h.entries.length&&h.entries.length<=32&&
 new Set(h.entries.map(e=>e.key)).size===h.entries.length && h.entries.every(e=>typeof e.key==='string'&&e.key.length<120&&Array.isArray(e.fallen)&&e.fallen.length<=8&&e.fallen.every(x=>/^ala-\d+$/.test(x))));
}
