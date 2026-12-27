// Theater contracts. All checks read the public campaign ledger; progress
// survives a reload, and rolling back a failed chapter removes its rewards.
const contracts = [
  {
    title: "The grain escort",
    sites: [1, 4],
    required: 1,
    goal: "Take Tibur or Nomentum without losing a formation.",
    qualifies: (r) => r.lost === 0,
    effect: "Grain carts deliver 3 supply.",
    doctrine: "Valeria brings her legionaries down the center road.",
    counter: "Charge her flank before she closes ranks.",
    tactic: "column",
  },
  {
    title: "Close the quays",
    sites: [1, 2, 5],
    required: 2,
    deadline: 6,
    goal: "Seize two of Tyndaris, Catana and Syracusae by day 6.",
    effect: "The captured fleet brings 30 denarii and 2 supply.",
    doctrine: "Hanno defends the crossings with covering fire.",
    counter: "Choose the least defended quay and get into melee.",
    tactic: "crossing",
  },
  {
    title: "The silver road",
    sites: [3, 5],
    required: 1,
    goal: "Take Osca for silver or Saguntum for morale. The first capture decides.",
    effect: "Osca pays 45 denarii. Saguntum restores 18 morale.",
    doctrine: "Virius sends cavalry to finish wounded formations.",
    counter: "Screen injured soldiers behind a healthy line.",
    tactic: "pursuit",
  },
  {
    title: "The twin passes",
    sites: [3, 5],
    required: 2,
    goal: "Secure Vercellae and Comum to open a scout route.",
    effect: "Scouts grant 1 extra opening Command in the Alps.",
    doctrine: "Brenna holds the center of the mountain pass.",
    counter: "Draw the sentries aside with ranged attacks.",
    tactic: "hold",
  },
  {
    title: "Extract the council",
    sites: [2, 6],
    required: 1,
    goal: "Win at Bibracte or Alesia with a legion still fighting.",
    qualifies: (r) => r.escort,
    effect: "Gain a legion or 23 denarii for a full roster.",
    doctrine: "Caturos targets the council’s infantry escorts.",
    counter: "Send cavalry ahead and advance the legion behind it.",
    tactic: "escort",
  },
  {
    title: "The bridgeheads",
    sites: [1, 3],
    required: 2,
    goal: "Secure Novaesium and Vetera on the Rhine.",
    effect: "Enemy reinforcements stop for this chapter.",
    doctrine: "Armin pushes riders over bridges to force a crossing.",
    counter: "Block the bridge exit. Shoot across the water.",
    tactic: "river",
  },
  {
    title: "Flank the gates",
    sites: [4, 6],
    required: 2,
    goal: "Take Apulum and Napoca to turn the northern gate.",
    effect: "Breach teams add 2 opening Momentum in Dacia.",
    doctrine: "Duras rallies the garrison around his legionaries.",
    counter: "Concentrate attacks before the defenders recover.",
    tactic: "gate",
  },
  {
    title: "Deny the ferries",
    sites: [6, 7],
    required: 2,
    goal: "Cut the ferry line at Sestos and Lysimachia.",
    effect: "The first enemy activation starts with 2 fewer Command.",
    doctrine: "Kotys sends fast skirmishers to seize the flanks.",
    counter: "Use a cavalry screen to catch the isolated advance.",
    tactic: "flank",
  },
  {
    title: "Break the archers",
    sites: [],
    required: 1,
    goal: "Win after moving into woodland to draw out mounted archers.",
    qualifies: (r) => r.cover,
    effect: "Recover 1 strength per cavalry formation after each win here.",
    doctrine: "Mithra keeps archers two hexes away from the line.",
    counter: "Approach under woodland cover, then strike at close range.",
    tactic: "kite",
  },
  {
    title: "Secure the wells",
    sites: [2, 4, 7],
    required: 2,
    goal: "Take two of Beroea, Epiphaneia and Raphanea.",
    effect: "Fresh water restores 1 supply after each win here.",
    doctrine: "Samas uses wooded ground to shield his skirmishers.",
    counter: "Deny cover and keep a reserve for the oasis.",
    tactic: "cover",
  },
  {
    title: "Cut off the convoy",
    sites: [3, 4, 5],
    required: 1,
    goal: "Win at Thysdrus, Hadrumetum or Thapsus in six rounds.",
    qualifies: (r) => r.rounds <= 6,
    effect: "Carry 3 extra supply into Latium, including retries.",
    doctrine: "Ilyas sends raiders after lightly armored scouts.",
    counter: "Withdraw scouts behind cavalry after firing.",
    tactic: "raider",
  },
  {
    title: "Escort the witnesses",
    sites: [8, 9],
    required: 2,
    goal: "Secure Labicum and Via Sacra before entering Rome.",
    effect: "Gain 100 renown and 20 morale for the final assault.",
    doctrine: "Cassian cuts down isolated forces before they can rally.",
    counter: "Stay within one hex of a friendly formation.",
    tactic: "isolate",
  },
];
export function commander(chapter) {
  return contracts[chapter].tactic;
}
export function theaterOrder(s) {
  const {
    title,
    goal,
    sites,
    required,
    effect,
    doctrine,
    counter,
    qualifies,
    deadline,
  } = contracts[s.chapter];
  const won = s.record.filter(
    (r) =>
      r.chapter === s.chapter &&
      r.win &&
      (!sites.length || sites.includes(r.target)) &&
      (!qualifies || qualifies(r)) &&
      (!deadline || r.day - 1 <= deadline),
  );
  const score = Math.min(required, new Set(won.map((r) => r.target)).size);
  const complete = score === required;
  const expired =
    !complete &&
    (s.held.includes(10) ||
      (deadline && s.day - Number(s.phase === "battle") > deadline) ||
      (sites.length > 0 &&
        sites.filter((i) => !s.held.includes(i)).length + score < required));
  const progress = complete
    ? "Secured"
    : expired
      ? "Missed"
      : score + " / " + required;
  const reward =
    complete && s.chapter === 2
      ? won[0].target === 3
        ? "Osca paid 45 denarii."
        : "Saguntum restored 18 morale."
      : effect;
  return {
    title,
    goal,
    sites: [...sites],
    effect: reward,
    doctrine,
    counter,
    complete,
    progress,
  };
}
// Earlier saves lacked chapter-specific rewards. Only an actual earned entry
// carries a benefit across a chapter boundary.
export function savedGrain(s) {
  return s.chapter === 11 &&
    s.record.some((r) => r.chapter === 10 && r.win && r.orderEarned)
    ? 3
    : 0;
}
