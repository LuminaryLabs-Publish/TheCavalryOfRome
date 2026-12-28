// A plan reserves no stores until the march is confirmed. Preview and deploy
// use the same calculation, including a late relief column and the day cap.
export const investments = {
  breach: { title: "Breach", cost: "18 denarii", effect: "Engineers weaken the gate guard by 1 strength." },
  blockade: { title: "Blockade", cost: "1 day and 1 supply", effect: "Cut defenders’ stores and morale. Relief arrives in round 4." },
  parley: { title: "Parley", cost: "25 denarii", effect: "Hire local guides. The garrison delays orders in round 1." },
};
export function assessSiege({ plan, gold, supply, day, deadline, reinforced }) {
  const result = {
    plan, gold: 0, supply: 0, days: 0, morale: 0, damage: 0, delay: 0,
    stores: 0, relief: 0, reason: "",
  };
  switch (plan) {
    case "cancel": return result;
    case "breach":
      result.gold = 18;
      result.damage = 1;
      break;
    case "blockade":
      result.days = 1;
      result.supply = 1;
      result.stores = 2;
      result.morale = 16;
      result.relief = reinforced ? 3 : 4;
      break;
    case "parley":
      result.gold = 25;
      result.delay = 2;
      break;
    default:
      throw Error("Unknown siege plan");
  }
  if (gold < result.gold) result.reason = "Insufficient denarii";
  if (supply < result.supply + 1) result.reason = "Reserve supply for the march";
  if (day + result.days >= deadline) result.reason = "Too late for this siege";
  return result;
}

export function applySiege(s, result) {
  if (result.reason) throw Error(result.reason);
  const t = s.session.battle, b = t.battle;
  const garrison = b.units.filter((u) => u.side === "defender");
  if (!garrison.length) throw Error("Missing garrison");
  s.supply -= result.supply;
  s.gold -= result.gold;
  s.day += result.days;
  t.players.defender.supply = Math.max(0, t.players.defender.supply - result.stores);
  for (const u of garrison) u.morale = Math.max(16, u.morale - result.morale);
  const guard = garrison.find((u) => u.type === "medium") ?? garrison[0];
  guard.strength = Math.max(1, guard.strength - result.damage);
  b.investment = { plan: result.plan, delay: result.delay, relief: result.relief };
}
