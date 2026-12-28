import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {openGame} from "../imperium/campaign.mjs";
import {startAt,patchAt,project,local,ground,sampleHeight} from "../imperium/riding.mjs";
const root=new URL('../imperium/',import.meta.url);
const docs=Object.fromEntries(readdirSync(root).filter(n=>n.endsWith(".nexus"))
 .map(n=>[n.split('.')[0],JSON.parse(readFileSync(new URL(n,root)))]));
const begin=async (state)=> (await openGame({...docs,state})).n.campaign;
test("The scout's route to Tibur follows the same East Ridge without spending a day",async()=>{
 const g=await begin(), before=g.getState(),world=await g.ridingGround();
 const t=world.sites.find(p=>p.i===1);
 assert.deepEqual(t.land,await g.scout());
 const spawn=startAt(t),[a,b]=local(t,spawn.x,spawn.z);
 assert.ok(Math.abs(a)<1e-10 && Math.abs(b-5.5)<1e-10);
 for(const cell of t.land.cells) {
   const [x,z]=project(t,cell.x,cell.z);
   const back=local(t,x,z);
   assert.ok(Math.abs(back[0]-cell.x)<1e-9&&Math.abs(back[1]-cell.z)<1e-9);
   assert.ok(Math.abs(sampleHeight(world,x,z)-t.base+.26-cell.h)<1e-6);
 }
 assert.deepEqual(g.getState(),before);
 const contact=await g.command({type:"march"});
 assert.deepEqual(contact.session.battle.battle.land,t.land);
 assert.equal(contact.day,2);
});
test("Terrain tiles share heights, normals and track edges and retain the same cover on return",async()=>{
 const game=await begin(),w=await game.ridingGround();
 for(const [x,z] of [[1,2],[-1,0],[0,-1]]) {
  const tile=(i,j)=>game.rangeTile(patchAt(w,i,j));
  const A=await tile(x,z),B=await tile(x+1,z),C=await tile(x,z+1);
  const a=A.mesh,b=B.mesh,c=C.mesh,n=a.n,r=n+1;
  for(let i=0;i<=n;i++){
    for(const [p,j,q,k] of [[a,i*r+n,b,i*r],[a,n*r+i,c,i]]){
       assert.equal(p.h[j],q.h[k]);
       assert.equal(p.trail[j],q.trail[k]);
       assert.deepEqual(p.normal.slice(j*3,j*3+3),q.normal.slice(k*3,k*3+3));
    }
  }
  for(const v of A.places)assert.equal(v.y,ground(a,v.x,v.z));
  assert.deepEqual(A,await tile(x,z));
 }
});
