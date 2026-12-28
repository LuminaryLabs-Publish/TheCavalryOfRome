import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEngine } from "../vendor/runtime.mjs";
import { mapFor } from "../imperium/war.mjs";
import {
  settlementOps, settlementActivity, updateRealm, validRealm, provinceState,
} from "../imperium/settlement.mjs";
import {
  provinceReport, provinceAction, provinceView, provinceButton,
} from "../imperium/settlement-view.mjs";

const doc = JSON.parse(readFileSync(new URL("../imperium/settlement.nexus", import.meta.url)));
const sequence = createEngine({sequence:{operations:settlementOps}}).n.sequence.prepare(doc);
const start = () => ({
  phase:"map",chapter:0,held:[0],day:1,gold:90,supply:6,target:1,
  roster:[{type:"heavy",hp:6}],morale:78,
});
async function step(s, order, changes = {}, map = mapFor(s.chapter), run = sequence) {
  const next = Object.assign(structuredClone(s), changes);
  await updateRealm(s, next, order, map, run);
  assert.ok(validRealm(next));
  return next;
}
const order = (s,i,name) => ({type:"province",i,order:name,day:s.day});
const rest = s => step(s,{type:"rest"},{day:s.day+1});
const march = s => step(s,{type:"march"},{
  phase:"battle",day:s.day+1,supply:s.supply-1,
  session:{battle:{players:{attacker:{command:4}}}},
});
const arrive = (s,win = true) => step(s,{type:"delegate"}, {
  phase:"report",target:1,held:win ? [0,1] : [0],
  report:{target:1,win,lost:win ? 0 : 1},
});
const tibur = async () => step(await arrive(await march(start())),{type:"ack"},{phase:"map"});
const cargo = r => r.convoys.reduce((sum,c) => sum+c.amount,0);
const sum = r => cargo(r) + r.sites.reduce((a,t) => a+t.stock,0);

test("The Sabine Road moves real grain into a Roman cart once, preserving army stores",async () => {
  const s = start(), m = mapFor(0);
  const preview = settlementActivity(s,m);
  assert.equal(preview.sites[1].damage,0);
  assert.equal(s.realm,undefined);
  const moving = await march(s);
  const report = await arrive(moving);
  assert.equal(sum(report.realm),sum(moving.realm));
  assert.equal(report.supply,moving.supply);
  assert.equal(report.gold,moving.gold);
  assert.equal(report.realm.sites[1].roman,true);
  assert.equal(report.realm.sites[1].scar,"battle");
  assert.ok(report.realm.convoys.some(c => c.from === 1 && c.to === 0 && c.amount > 0));
  assert.match(provinceReport(report,m),/bound for Roma/);
  const restored = JSON.parse(JSON.stringify(report));
  const next = await step(restored,{type:"ack"},{phase:"map"});
  assert.deepEqual(next.realm,report.realm);
  assert.deepEqual((await step(next,{type:"inspect"})).realm,next.realm);
  const loss = await arrive(moving,false);
  assert.equal(loss.realm.sites[1].roman,false);
  assert.ok(loss.realm.sites[1].damage > report.realm.sites[1].damage);
  const retry = await step({...loss,phase:"lost"},{type:"retry"},start());
  assert.equal(retry.realm,undefined);
});

test("Ignoring a damaged road delays grain. Repairs and patrols offer distinct remedies",async () => {
  const s = await tibur();
  const neglected = await rest(s);
  assert.ok(neglected.realm.convoys.some(c => c.from === 1 && c.depart === 2));
  const diverted = await rest(neglected);
  assert.ok(!diverted.realm.convoys.some(c => c.depart === 2));
  const crew = await step(s,order(s,1,"repair"));
  assert.equal(crew.gold,s.gold-9);
  assert.equal(crew.realm.sites[1].repairDue,s.day+1);
  await assert.rejects(step(crew,order(crew,0,"relief")),/unavailable/);
  const clear = await rest(crew);
  assert.equal(clear.realm.sites[1].scar,"battle");
  assert.equal(clear.realm.sites[1].damage,0);
  assert.equal(clear.realm.sites[0].book.arrivals,3);
  await assert.rejects(step(clear,order(s,1,"repair")),/Stale/);
  const patrol = await step(s,order(s,1,"patrol"));
  assert.equal(patrol.supply,s.supply-1);
  assert.equal(settlementActivity(patrol,mapFor(0)).convoys.find(c=>c.from===1).guarded,true);
  const battle = await march({...patrol,target:3});
  assert.equal(battle.session.battle.players.attacker.command,3);
  assert.equal(battle.realm.sites[0].book.arrivals,3);
  assert.equal(battle.realm.escort,false);
  await assert.rejects(step({...s,roster:[]},order(s,1,"patrol")),/unavailable/);
});

test("A safe passage agreement changes trade. Assailing an ally exacts its advertised price",async () => {
  const s = start();
  await assert.rejects(step(s,order(s,3,"pact")),/unavailable/);
  const treaty = await step(s,order(s,1,"pact"));
  assert.equal(treaty.gold,s.gold-7);
  assert.equal(treaty.realm.sites[1].truceUntil,4);
  assert.ok(settlementActivity(treaty,mapFor(0)).sites[1].truce);
  const broken = await march(treaty);
  assert.equal(broken.morale,s.morale-5);
  assert.equal(broken.realm.sites[1].truceUntil,0);
  assert.equal(broken.realm.sites[1].scar,"broken");
  let aged = treaty;
  for(let j=0;j<4;j++) aged = await rest(aged);
  assert.equal(aged.realm.sites[1].truceUntil,0);
  assert.ok(aged.realm.log.some(e => e.event === "expired"));
});

test("Market, relief and patrol orders cannot mint supplies or spend beyond the cap",async () => {
  const s = {...await tibur(),supply:19};
  const bought = await step(s,order(s,1,"purchase"));
  assert.equal(bought.supply,20);
  assert.equal(sum(bought.realm),sum(s.realm)-1);
  await assert.rejects(step({...s,supply:20},order(s,1,"purchase")),/unavailable/);
  await assert.rejects(step({...s,gold:0},order(s,1,"purchase")),/unavailable/);
  const relief = await step(s,order(s,1,"relief"));
  assert.equal(relief.supply,18);
  assert.equal(sum(relief.realm),sum(s.realm)+3);
  assert.ok(relief.realm.sites[1].trust > s.realm.sites[1].trust);
  for(const a of ["relief","patrol"]) {
    await assert.rejects(step({...s,supply:0},order(s,1,a)),/unavailable/);
    await assert.rejects(step({...s,phase:"battle"},order(s,1,a)),/Stale/);
  }
  await assert.rejects(step(s,order(s,1,"invent")),/unavailable/);
});

test("Province factory is replayable, conserves cargo and rejects duplicate shipments",async () => {
  let s = await tibur();
  assert.deepEqual((await tibur()).realm,s.realm);
  const unsafe = structuredClone(s);
  unsafe.realm.convoys.push(unsafe.realm.convoys[0]);
  assert.equal(validRealm(unsafe),false);
  const tampered = structuredClone(s);
  tampered.realm.sites[0].stock += 1;
  assert.equal(validRealm(tampered),false);
  for(let day=3;day<=18;day++) {
    const next = await rest(s);
    const replay = await step(s,{type:"rest"},{day},mapFor(0),null);
    assert.deepEqual(next.realm,replay.realm);
    const change = next.realm.sites.reduce((n,{book:b})=>n+b.crop-b.use-b.loss,0);
    assert.equal(sum(next.realm),sum(s.realm)+change);
    s = JSON.parse(JSON.stringify(next));
  }
});

test("The commander preview and order use the same province and strategic day",async () => {
  const s = await tibur(), m=mapFor(0);
  const html = provinceView(s,m);
  assert.match(provinceButton(s,m),/data-ui="province-1"/);
  assert.match(html,/Tibur → Roma/);
  assert.match(html,/data-ui="province-1-repair-2"/);
  let received = null;
  assert.ok(provinceAction("province-1-repair-2",s,m,()=>{},a=>{received=a;}));
  assert.deepEqual(received,order(s,1,"repair"));
  assert.equal(provinceAction("plans",s,m),false);
  assert.equal(provinceButton({...s,phase:"battle"},m),"");
});

test("A returning sector restores scars and stock without copying old transactions",async () => {
  const m=mapFor(0);
  const sector = {...start(),frontier:{serial:12,war:{towns:[[53,34,2,15,"battle"]]}}};
  const current=provinceState(sector,m);
  assert.equal(current.war,12);
  const t=current.sites[0];
  assert.equal(t.scar,"battle");
  assert.equal(t.book.open,15);
  assert.equal(t.stock,15);
  assert.equal(t.damage,2);
  assert.equal(t.trust,34);
  assert.equal(t.unrest,53);
  const s = {...sector,realm:current};
  assert.ok(validRealm(s));
  assert.ok(!validRealm({...s,frontier:{...s.frontier,serial:13}}));
  await assert.rejects(step({...s,frontier:{...s.frontier,outcome:"peace"}},order(s,0,"relief")),/ended/);
});
