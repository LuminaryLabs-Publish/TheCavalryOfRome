import test from 'node:test';
import assert from 'node:assert/strict';
import { createEncounterCombatState, performCombatAction, reachableHexes, attackPreview } from '../tactical/hex-combat.mjs';

for (const [terrain, steps, cost, charge] of [['wood',1,2,false],['field',1,1,false],['field',2,2,true]]) {
  test(`Cavalry crossing ${steps} ${terrain} hexes uses actual distance for a charge`,()=>{
    const initial=createEncounterCombatState({active:true,board:{radius:4,
      cells:[{q:0,r:0,unitId:'rider',unitType:'heavy',side:'attacker'},
        {q:steps+1,r:0,unitId:'line',unitType:'medium',side:'defender'}],
      featureCells:terrain==='wood'?[{q:1,r:0,type:'wood',movement:'difficult',blocksLineOfSight:true}]:[]}});
    const cell=reachableHexes(initial,'rider').find(c=>c.q===steps&&c.r===0);
    assert.deepEqual([cell.steps,cell.cost,cell.charge],[steps,cost,charge]);
    const expected=Array.from({length:steps},(_,i)=>({q:i+1,r:0}));
    assert.deepEqual(cell.path,expected);
    // The client cannot obtain a charge by lying about steps or route.
    const move=performCombatAction(initial,{type:'move',unitId:'rider',q:steps,r:0,steps:999,path:[]});
    assert.equal(move.state.units[0].movedSteps,steps);
    assert.deepEqual(move.events[0].path,expected);
    const preview=attackPreview(move.state,'rider','line');
    assert.deepEqual(preview,{charge,damage:charge?6:4,counter:charge?0:1});
    const hit=performCombatAction(move.state,{type:'attack',unitId:'rider',targetUnitId:'line'});
    assert.equal(hit.events[0].charge,charge);
    assert.equal(hit.events[0].damage,preview.damage);
    assert.equal(hit.events[1].damage??0,preview.counter);
    assert.equal(attackPreview(hit.state,'rider','line'),null);
  });
}
