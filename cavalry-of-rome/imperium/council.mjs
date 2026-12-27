// Chapter plans belong to the solo campaign. Resolve effects only on a fresh
// deployment or a confirmed capture. Reading a save or preview is inert.
import { RULES } from "../multiplayer/turn-rules.mjs";

const side = (b, army, type) =>
  b.units.filter((u) => u.side === army && (!type || u.type === type));
const standing = (b, type) =>
  side(b, "attacker", type).filter(
    (u) => u.status === "ready" && u.strength > 0,
  );
const crossing = (b) => b.features.some((f) => f.type === "bridge");
const add = (o, k, value, max) => {
  const before = o[k];
  o[k] = Math.min(max, before + value);
  return o[k] - before;
};
const stores = (s, n) => {
  const amount = add(s, "supply", n, 20);
  return amount ? "+" + amount + " supply" : "Stores full";
};
const silver = (s, n) => {
  s.gold += n;
  return "+" + n + " denarii";
};
const recover = (s, amount, limit, type) => {
  let healed = 0;
  for (const unit of s.roster)
    if (!type || type === unit.type)
      healed += add(unit, "hp", amount, limit(unit));
  return healed ? "+" + healed + " strength" : "At full strength";
};
const demoralize = (b, type, n) => {
  for (const u of side(b, "defender", type)) u.morale -= n;
};
// Exchange actual cards. Never duplicate an instance or change the deck size.
function deal(p, type) {
  if (p.hand.some((card) => card.type === type)) return;
  const i = p.drawPile.findIndex((card) => card.type === type);
  [p.hand[0], p.drawPile[i]] = [p.drawPile[i], p.hand[0]];
}

const plans = [
  {
    question: "The grain carts have fallen behind. Where do the riders go?",
    options: [
      {
        name: "Guard the carts",
        effect: "Win with a legion still fighting to recover 1 supply.",
        capture: (s, b) => standing(b, "medium").length && stores(s, 1),
      },
      {
        name: "Race ahead",
        effect: "Open each Wedge battle with 1 extra Command.",
        deploy(s, b, p) {
          if (s.stance === 1) add(p, "command", 1, RULES.commandCap);
        },
      },
    ],
  },
  {
    question: "Empty merchant ships lie at anchor. Who gets the hulls?",
    options: [
      {
        name: "Auction the fleet",
        effect: "Earn 18 extra denarii at Tyndaris, Catana and Syracusae.",
        capture: (s) => [1, 2, 5].includes(s.target) && silver(s, 18),
      },
      {
        name: "Build pontoons",
        effect: "Gain 2 opening Momentum on maps with bridges.",
        deploy(s, b, p) {
          if (crossing(b)) add(p, "momentum", 2, RULES.momentumCap);
        },
      },
    ],
  },
  {
    question: "Two cities bid for the ore wagons. Which road will you hold?",
    options: [
      {
        name: "Pay the miners",
        effect: "After taking Osca, draw Reserve Cohort in every opening hand.",
        deploy(s, b, p) {
          if (s.held.includes(3)) deal(p, "reserve-cohort");
        },
      },
      {
        name: "Arm the port",
        effect: "After taking Saguntum, enemy cavalry start at −20 morale.",
        deploy(s, b) {
          if (s.held.includes(5)) demoralize(b, "heavy", 20);
        },
      },
    ],
  },
  {
    question: "Snow closes the pass. Where should the engineers dig?",
    options: [
      {
        name: "Block the high road",
        effect: "Stop Brenna’s reserves from joining any battle.",
        blockReserves: true,
      },
      {
        name: "Shelter the wounded",
        effect: "Each win heals 1 strength per surviving formation.",
        capture: (s, b, limit) => recover(s, 1, limit),
      },
    ],
  },
  {
    question: "The delegates have split up. Who escorts them to safety?",
    options: [
      {
        name: "Form a shield wall",
        effect: "Legions start with 15 extra morale in Line.",
        deploy(s, b) {
          if (s.stance === 0)
            for (const u of side(b, "attacker", "medium"))
              add(u, "morale", 15, 100);
        },
      },
      {
        name: "Use the ferrymen",
        effect: "Win with a formation on the center row for 14 extra denarii.",
        capture: (s, b) => standing(b).some((u) => u.r === 0) && silver(s, 14),
      },
    ],
  },
  {
    question: "The Rhine runs high. How will you force a crossing?",
    options: [
      {
        name: "Float the baggage",
        effect: "Open bridge battles with 2 extra battle Supply.",
        deploy(s, b, p) {
          if (crossing(b)) add(p, "supply", 2, RULES.supplyCap);
        },
      },
      {
        name: "Ambush the pickets",
        effect: "At bridges, enemy skirmishers start at −1 strength.",
        deploy(s, b) {
          if (crossing(b))
            for (const u of side(b, "defender", "light")) u.strength--;
        },
      },
    ],
  },
  {
    question: "Two gatehouses command the valley. Which falls first?",
    options: [
      {
        name: "Break Apulum",
        effect: "Hold Apulum to cut enemy legion morale by 18 at deployment.",
        deploy(s, b) {
          if (s.held.includes(4)) demoralize(b, "medium", 18);
        },
      },
      {
        name: "Reopen Napoca",
        effect:
          "From the capture of Napoca onward, each win yields 20 denarii extra.",
        capture: (s) => s.held.includes(6) && silver(s, 20),
      },
    ],
  },
  {
    question: "Your ships can blockade the narrows or land men behind Kotys.",
    options: [
      {
        name: "Cut the ferry ropes",
        effect:
          "Take Sestos or Lysimachia to halve opening enemy Supply, rounded down.",
        deploy(s, b, p, enemy) {
          if (s.held.includes(6) || s.held.includes(7))
            enemy.supply = Math.floor(enemy.supply / 2);
        },
      },
      {
        name: "Land the marines",
        effect: "Open every battle with Marching Cadence in hand.",
        deploy: (s, b, p) => deal(p, "marching-cadence"),
      },
    ],
  },
  {
    question: "Mounted archers stalk the column. Who rides on the flanks?",
    options: [
      {
        name: "Send the scouts",
        effect: "In Screen, enemy skirmishers start at −22 morale.",
        deploy(s, b) {
          if (s.stance === 2) demoralize(b, "light", 22);
        },
      },
      {
        name: "Protect the remounts",
        effect:
          "Win in six rounds or fewer to heal 2 strength per cavalry unit.",
        capture: (s, b, limit) => b.turn <= 6 && recover(s, 2, limit, "heavy"),
      },
    ],
  },
  {
    question: "You can carry water for a short dash or map the springs.",
    options: [
      {
        name: "Ride by moonlight",
        effect: "Win in five rounds or fewer to recover 1 supply.",
        capture: (s, b) => b.turn <= 5 && stores(s, 1),
      },
      {
        name: "Restore the cisterns",
        effect: "Gain 3 supply at Beroea, Epiphaneia and Raphanea.",
        capture: (s) => [2, 4, 7].includes(s.target) && stores(s, 3),
      },
    ],
  },
  {
    question: "Ilyas has divided his convoy. Where should the riders strike?",
    options: [
      {
        name: "Seize the stores",
        effect:
          "At Thysdrus, Hadrumetum and Thapsus all foes start at −15 morale.",
        deploy(s, b) {
          if ([3, 4, 5].includes(s.target)) demoralize(b, null, 15);
        },
      },
      {
        name: "Ride down the rear",
        effect: "Win with cavalry in the enemy half for 16 extra denarii.",
        capture: (s, b) =>
          standing(b, "heavy").some((u) => u.r > 0) && silver(s, 16),
      },
    ],
  },
  {
    question: "The Senate will hear the witnesses. When should they speak?",
    options: [
      {
        name: "Read the charges",
        effect: "Enemy legions start at −12 morale throughout Latium.",
        deploy: (s, b) => demoralize(b, "medium", 12),
      },
      {
        name: "Wait for the gates",
        effect:
          "Hold Labicum and Via Sacra to start every foe in Rome at −1 strength.",
        deploy(s, b) {
          if (s.target === 10 && s.held.includes(8) && s.held.includes(9))
            for (const u of side(b, "defender")) u.strength--;
        },
      },
    ],
  },
];

const validChoice = (i) => i === 0 || i === 1;
const selected = (s) => plans[s.chapter].options[s.councils?.[s.chapter]];

export function validCouncils(s) {
  const history = s.councils;
  return (
    history === undefined ||
    (history !== null &&
      typeof history === "object" &&
      !Array.isArray(history) &&
      Object.entries(history).every(
        ([key, i]) =>
          /^(?:[0-9]|1[01])$/.test(key) &&
          Number(key) <= s.chapter &&
          validChoice(i),
      ))
  );
}

export function council(s, chapter = s.chapter) {
  const { question, options } = plans[chapter];
  const index = s.councils?.[chapter] ?? null;
  const choices = options.map(({ name, effect }) => ({ name, effect }));
  return {
    question,
    options: choices,
    active: choices[index] ?? null,
    index,
    available:
      chapter === s.chapter &&
      s.phase === "map" &&
      !s.record.some((r) => r.chapter === chapter) &&
      s.held.length === 1,
  };
}

export function chooseCouncil(s, i) {
  if (!council(s).available) throw Error("The first march has already begun");
  if (i === null) {
    if (s.councils) delete s.councils[s.chapter];
  } else {
    if (!validChoice(i)) throw Error("Unknown council plan");
    s.councils ??= {};
    s.councils[s.chapter] = i;
  }
}

export const blocksReserves = (s) => selected(s)?.blockReserves === true;
export function deployCouncil(s, t) {
  selected(s)?.deploy?.(s, t.battle, t.players.attacker, t.players.defender);
}
export function rewardCouncil(s, battle, capacity) {
  const effect = selected(s)?.capture?.(s, battle, capacity);
  if (effect) s.report.councilEffect = effect;
}
