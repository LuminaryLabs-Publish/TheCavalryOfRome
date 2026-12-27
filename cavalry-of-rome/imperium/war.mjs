// Each theater starts with a supply base. Sites 1–9 are optional beyond the
// seal requirement. The last site is the enemy seat.
export const theaters = [
  [
    "The Sabine Road",
    "Italia",
    "Valeria",
    "olive",
    "sun",
    "Raiders have taken the road east. Open a path for the grain carts before the gates of Rome close.",
    "The carts arrive under a flag of truce. One driver carries a strip of sailcloth marked with a black sun.",
    "Roma|Tibur|Fidenae|Cures|Nomentum|Amiternum|Reate|Veii|Narnia|Spoletium|Asculum",
  ],
  [
    "The Empty Harbors",
    "Sicilia",
    "Hanno",
    "coast",
    "mist",
    "The black sun flies from empty ships. Seize the quays and find out who bought the crews.",
    "Hanno gives up the fleet ledger. The payments came from the silver roads of Iberia.",
    "Messana|Tyndaris|Catana|Aetna|Enna|Syracusae|Gela|Thermae|Agrigentum|Panormus|Lilybaeum",
  ],
  [
    "A Debt in Silver",
    "Hispania",
    "Virius",
    "ochre",
    "dust",
    "Mine captains have been paid twice. Follow the ore wagons inland and break their escort.",
    "A captured courier will talk only to the men who guarded the northern pass.",
    "Tarraco|Dertosa|Ilerda|Osca|Bilbilis|Saguntum|Toletum|Segobriga|Emerita|Hispalis|Corduba",
  ],
  [
    "The White Pass",
    "Alpes",
    "Brenna",
    "alpine",
    "snow",
    "Snow has closed the high road. The scouts report two ways through and fires along both.",
    "Under the ice lies a Roman standard with the name of its legion filed away.",
    "Genua|Hasta|Taurini|Vercellae|Eporedia|Comum|Segusio|Aosta|Octodurus|Brigantio|Vienna",
  ],
  [
    "The Oathbreakers",
    "Gallia",
    "Caturos",
    "pine",
    "rain",
    "A legion has vanished in the riverlands. Reach the council before its delegates disperse.",
    "The delegates name a Roman paymaster. He fled east under the protection of the river guard.",
    "Lugdunum|Matisco|Bibracte|Avaricum|Augustodunum|Cenabum|Alesia|Vesontio|Autessiodurum|Durocortorum|Lutetia",
  ],
  [
    "Beyond the Rhine",
    "Germania",
    "Armin",
    "pine",
    "mist",
    "The river guard moves at night. Claim their bridgeheads and close the forest tracks.",
    "In a ruined watchtower your scouts recover a charter dividing the frontier between twelve captains.",
    "Bonna|Novaesium|Colonia|Vetera|Aliso|Mogontiacum|Nida|Bingium|Lopodunum|Argentoratum|Mattiacum",
  ],
  [
    "The Broken Seal",
    "Dacia",
    "Duras",
    "alpine",
    "rain",
    "Only the king of the mountains can identify the seal. His gatehouses are already at war.",
    "The king recognizes a falcon once carried by a cavalry commander in the east.",
    "Drobeta|Tibiscum|Romula|Dierna|Apulum|Potaissa|Napoca|Porolissum|Buridava|Costesti|Sarmizegetusa",
  ],
  [
    "The Bronze Strait",
    "Thracia",
    "Kotys",
    "coast",
    "sun",
    "The falcon sails at sunrise. Shut the narrows before the eastern riders can be ferried across.",
    "You seize the flagship and find its hold filled with saddles for an army twice your size.",
    "Philippi|Maroneia|Abdera|Aenus|Perinthus|Bizye|Sestos|Lysimachia|Hadrianopolis|Selymbria|Byzantium",
  ],
  [
    "Hooves of Fire",
    "Asia Minor",
    "Mithra",
    "ochre",
    "dust",
    "Across the plateau horse archers are gathering under a borrowed eagle. Divide them before they unite.",
    "A wounded standard bearer names the buyer. He was once your own prefect.",
    "Nicomedia|Nicaea|Prusa|Abydos|Pergamum|Sardis|Ephesus|Laodicea|Apamea|Synnada|Ancyra",
  ],
  [
    "The Painted Wells",
    "Syria",
    "Samas",
    "desert",
    "sun",
    "Your old prefect needs water for the return march. Secure the wells marked on his stolen charts.",
    "The last well is dry. The prefect has abandoned the desert and taken ship for Africa.",
    "Antiochia|Seleucia|Beroea|Chalcis|Epiphaneia|Emesa|Apamia|Raphanea|Damascus|Dura|Palmyra",
  ],
  [
    "The Last Granary",
    "Africa",
    "Ilyas",
    "desert",
    "dust",
    "The rebel fleet is loading winter grain. Break the harbor guard before the last convoy sails.",
    "One ship slips through. Its destination is the harbor where your campaign began.",
    "Leptis|Sabratha|Tacape|Thysdrus|Hadrumetum|Thapsus|Sufetula|Thugga|Utica|Clupea|Carthago",
  ],
  [
    "The Eagle Returns",
    "Latium",
    "Cassian",
    "olive",
    "rain",
    "Cassian holds the gates and calls you traitor. Bring the witnesses through the storm and end his claim.",
    "Before the Senate, the twelve seals tell the story. Cassian lays down his sword. At dusk the cavalry rides home through streets bright with lamps.",
    "Ostia|Portus|Laurentum|Aricia|Alba|Tusculum|Praeneste|Gabii|Labicum|Via Sacra|Roma",
  ],
].map(([title, region, leader, biome, weather, brief, ending, names], id) => ({
  title,
  region,
  leader,
  biome,
  weather,
  brief,
  ending,
  names: names.split("|"),
  id,
  quota: 4 + Math.floor(id / 4),
}));
export const ranks = ["heavy", "medium", "light"];
export const names = {
  heavy: "Cavalry",
  medium: "Legion",
  light: "Skirmishers",
};
export const prices = { heavy: 34, medium: 23, light: 17 };
export const traits = [
  "Granary",
  "Foundry",
  "Shrine",
  "Barracks",
  "Watchtower",
  "Market",
];
export const benefits = [
  "+2 supply",
  "+30 denarii",
  "+8 morale",
  "Free legion",
  "+1 opening command",
  "+18 denarii · +1 supply",
];
export const formations = ["Line", "Wedge", "Screen"];
export const stanceNotes = [
  "Balanced line. +1 opening supply.",
  "Mounted spearhead. +1 momentum, −8 morale.",
  "Forward scouts. +12 morale, −1 supply.",
];
const roads = [
  [0, 1],
  [0, 2],
  [1, 3],
  [1, 4],
  [2, 4],
  [2, 5],
  [3, 6],
  [4, 6],
  [4, 7],
  [5, 7],
  [6, 8],
  [7, 9],
  [8, 10],
  [9, 10],
];
const layout = [
  [-7, 0],
  [-4.7, -2.2],
  [-4.8, 2.3],
  [-1.6, -3.85],
  [-1.8, 0],
  [-1.45, 3.7],
  [1.55, -2.05],
  [1.6, 2.08],
  [4.55, -3.35],
  [4.55, 3.45],
  [6.95, 0],
];
export function mapFor(id) {
  const t = theaters[id],
    edges = roads.map((a) => a.slice());
  if (id % 3 !== 1) edges.push([6, 7]);
  if (id % 3 !== 0) edges.push([3, 4], [4, 5]);
  if (id % 2) edges.push([8, 9]);
  const sites = layout.map(([x, z], i) => ({
    i,
    x: x + Math.sin(i * 7 + id) * 0.29,
    z: (z + Math.cos(i * 3 + id) * 0.32) * (id % 2 ? -1 : 1),
    name: t.names[i],
    kind: (i + id * 3 - 1 + 6) % 6,
    foes:
      i === 0
        ? 0
        : Math.min(
            7,
            2 + Math.floor(i / 4) + Math.floor(id / 4) + (i === 10 ? 1 : 0),
          ),
    links: edges
      .filter((e) => e.includes(i))
      .map((e) => (e[0] === i ? e[1] : e[0])),
  }));
  return { sites, edges, ...t };
}
export function route(s, i) {
  if (!Number.isInteger(i) || i < 0 || i > 10) return "Unknown";
  if (s.held.includes(i)) return "Roman";
  const m = mapFor(s.chapter);
  if (!m.sites[i].links.some((n) => s.held.includes(n))) return "Isolated";
  if (i === 10 && s.held.length <= m.quota) return "Guarded";
  return "Open";
}
export const key = (q, r) => q + "," + r;
export const hexes = (radius) => {
  let cells = [];
  for (let q = -radius; q <= radius; q++)
    for (let r = -radius; r <= radius; r++)
      if (Math.abs(q + r) <= radius) cells.push({ q, r });
  return cells;
};
export const point = ({ q, r }) => [Math.sqrt(3) * (q + r / 2), -1.5 * r];
export function encounter({
  chapter,
  target,
  roster,
  stance,
  reinforced = false,
  difficulty,
}) {
  const site = mapFor(chapter).sites[target],
    seed = chapter * 11 + target;
  const radius = 4,
    river = seed % 3 === 2,
    features = [],
    cells = [];
  const blocked = [];
  for (const { q, r } of hexes(radius)) {
    const hash = Math.abs(19 * q + 37 * r + seed * 13 + q * r * 17);
    let type = "field";
    if (r === 0 && river)
      type = q === 0 || Math.abs(q) === 3 ? "bridge" : "river";
    else if (q === -Math.trunc(r / 2)) type = "road";
    else if (hash % 6 === 0 && Math.abs(r) <= 1 && Math.abs(q) > 1)
      type = "rock";
    else if (hash % 5 < 1) type = "wood";
    else if (hash % 13 === 1) type = "farm";
    if (type === "field") continue;
    const obstacle = ["rock", "river"].includes(type);
    if (obstacle) blocked.push(key(q, r));
    features.push({
      q,
      r,
      type,
      obstacle,
      movement: obstacle
        ? "impassable"
        : type === "wood"
          ? "difficult"
          : "open",
      blocksLineOfSight: ["wood", "rock"].includes(type),
    });
  }
  const positions = [
    [1, -2],
    [0, -2],
    [2, -2],
    [-1, -2],
    [3, -2],
    [1, -3],
    [2, -3],
    [-2, -2],
  ];
  const enemy = [
    "medium",
    "light",
    "heavy",
    "medium",
    "heavy",
    "light",
    "medium",
    "heavy",
  ];
  for (const side of ["attacker", "defender"]) {
    const roman = side === "attacker";
    const choices = roman
      ? roster
          .slice()
          .sort((a, b) => ranks.indexOf(a.type) - ranks.indexOf(b.type))
      : Array.from(
          {
            length:
              site.foes +
              Number(reinforced) +
              (difficulty === "veteran" ? 1 : 0),
          },
          (_, i) => ({
            id: "enemy-" + i,
            type: enemy[(i + seed) % enemy.length],
          }),
        );
    choices.forEach(({ id, type }, i) => {
      let [q, r] = positions[i];
      if (roman && i === 0 && stance === 1) {
        q = 0;
        r = -1;
      }
      if (roman && stance === 2 && type === "light" && i <= 4) {
        q = i - 2;
        r = -1;
        if (Math.abs(q) > 1 || blocked.includes(key(q, r))) {
          [q, r] = positions[i];
        }
      }
      if (!roman) {
        q = -q;
        r = -r;
      }
      cells.push({
        q,
        r,
        unitId: id,
        unitType: type,
        label: names[type] + " " + (i + 1),
        side,
      });
    });
  }
  return {
    active: true,
    kind: "arrival",
    board: { radius, cells, featureCells: features, blockedCells: blocked },
  };
}

// Every third day the rival commander shifts a reserve onto an open road.
// The preview and the actual deployment share this choice.
export function guardedRoad(s) {
  if (s.day % 3 !== 0) return -1;
  const roads = mapFor(s.chapter).sites.filter(
    (p) => p.foes < 7 && route(s, p.i) === "Open",
  );
  return roads.length ? roads[(s.day / 3 + s.chapter) % roads.length].i : -1;
}
export const missions = [
  ["No formation lost", (b, lost) => lost === 0],
  ["Win in six rounds", (b) => b.turn <= 6],
  [
    "Keep cavalry in the field",
    (b) =>
      b.units.some(
        (u) =>
          u.side === "attacker" && u.type === "heavy" && u.status === "ready",
      ),
  ],
  [
    "Reach the enemy half",
    (b) =>
      b.units.some(
        (u) => u.side === "attacker" && u.r > 0 && u.status === "ready",
      ),
  ],
  [
    "Hold the crossing",
    (b) =>
      b.units.some(
        (u) => u.side === "attacker" && u.r === 0 && u.status === "ready",
      ),
  ],
  [
    "Keep every survivor at 3+ strength",
    (b) =>
      b.units
        .filter((u) => u.side === "attacker" && u.strength)
        .every((u) => u.strength >= 3),
  ],
];
export const mission = (chapter, i) =>
  missions[(i + chapter * 5 - 1) % missions.length];
