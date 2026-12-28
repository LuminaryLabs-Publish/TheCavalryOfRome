// Campaign formations only. All distances are measured in axial cells, heights
// in hex radii. The network rules never attach a surveyed land record.
const key = (c) => c.q + "," + c.r;
const live = (u) => u.status === "ready" && u.strength > 0;
const distance = (a, b) => Math.max(
  Math.abs(a.q - b.q), Math.abs(a.r - b.r),
  Math.abs(a.q + a.r - b.q - b.r),
);
const paved = (p) => p.type === "road" || p.type === "bridge";
const fatigued = (u) => (u.fatigue ?? 0) >= 5;
const offset = (a, b) => ({ q: b.q - a.q, r: b.r - a.r });
// Twice the planar dot product, exact for axial coordinates.
const dot = (a, b) => (2 * a.q + a.r) * b.q + (2 * a.r + a.q) * b.r;
const rise = (a, b) => Math.round(1000 * (b.h - a.h));
const line = (b, u) => u.side === "attacker" && b.posture === 0;
const wedge = (b, u) => u.side === "attacker" && b.posture === 1;
const screen = (b, u) => u.side === "attacker" && b.posture === 2;

export function surveyGrid(b) {
  return new Map(b.land.cells.map((cell) => [key(cell), cell]));
}

// Each edge pays for its steepest obstruction, never twice for the same
// difficult ground. A steep cell always remains reachable in one activation.
export function slopeCost(grid, from, to, cost) {
  const a = grid.get(key(from)), z = grid.get(key(to));
  if (!a || !z) return Infinity;
  const ascent = rise(a, z);
  return Math.max(cost, ascent >= (paved(a) && paved(z) ? 980 : 710) ? 2 : 1);
}

export function marchQuality(b, grid, u, path) {
  let prev = grid.get(key(u)), heading = null, climb = 0, turn = false, crowded = false;
  for (const step of path) {
    const dest = grid.get(key(step));
    climb += Math.max(0, rise(prev, dest));
    const direction = offset(prev, dest);
    if (heading && dot(heading, direction) < 2) {
      // A two-cell bend sweeps the inside corner too. A lane occupied by rock,
      // woodland, water or another formation cannot support a cavalry charge.
      const inside = { q: dest.q - heading.q, r: dest.r - heading.r };
      const cell = grid.get(key(inside));
      if (dot(heading, direction) <= 0) turn = true;
      if (!cell || ["rock", "wood", "river"].includes(cell.type) ||
          b.units.some((x) => live(x) && x.id !== u.id && !distance(x, inside)))
        crowded = true;
    }
    heading = direction;
    prev = dest;
  }
  const steep = climb > (wedge(b, u) ? 610 : 480);
  const riding = u.type === "heavy" && !u.acted && path.length >= 2;
  const fatigue = Math.min(8, (u.fatigue ?? 0) + path.length + Number(steep));
  const reason = steep ? "Uphill" : turn || crowded ? "Tight turn" :
    fatigue >= 5 ? "Tired" : prev.type === "wood" ? "Trees" : "";
  return {
    charge: riding && !reason,
    heading,
    fatigue,
    note: riding && reason ? reason + " · no charge" :
      steep ? "Uphill" : prev.type === "wood" ? "Cover" :
      u.type === "light" ? "Scout" : "",
  };
}

// Each firing or spotting ray is sampled once at deployment. This catches
// raised lips between plinths, which a center-only test cannot see. Keep
// only obscured pairs, in stable order, to survive replay and save/restore.
const cellId = ({ q, r }) => (q + 4) * 9 + r + 4;
const pair = (a, z) => {
  const x = cellId(a), y = cellId(z);
  return Math.min(x, y) * 81 + Math.max(x, y);
};
export function traceRidges(land, height) {
  const obscured = {};
  for (let i = 0; i < land.cells.length; i++) {
    const a = land.cells[i];
    for (const z of land.cells.slice(i + 1)) {
      const n = distance(a, z);
      if (n < 2 || n > 3) continue;
      for (let j = 1; j < 6 * n; j++) {
        const t = j / (6 * n);
        const ground = height(land, a.x + (z.x - a.x) * t, a.z + (z.z - a.z) * t);
        if (Math.round((ground - a.h - (z.h - a.h) * t) * 1000) >= 290) {
          obscured[pair(a, z)] = true;
          break;
        }
      }
    }
  }
  return obscured;
}

// A point on a hex edge belongs to both cells. Inspect all nearest centers
// there so that reversing a shot cannot change which ridge blocks it.
export function sight(b, a, z, grid = surveyGrid(b)) {
  const n = distance(a, z);
  if (n <= 1) return true;
  if (b.obscured?.[pair(a, z)]) return false;
  const source = grid.get(key(a)), target = grid.get(key(z));
  if (!source || !target) return false;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const q = a.q + t * (z.q - a.q), r = a.r + t * (z.r - a.r);
    const eye = source.h + t * (target.h - source.h) + 0.29;
    let best = Infinity, blocked = false;
    for (let x = Math.floor(q); x <= Math.ceil(q); x++) {
      for (let y = Math.floor(r); y <= Math.ceil(r); y++) {
        const dx = q - x, dy = r - y;
        const d = dx * dx + dy * dy + dx * dy;
        if (d > best + 1e-8) continue;
        if (d < best - 1e-8) blocked = false;
        best = d;
        const cell = grid.get(x + "," + y);
        if (!cell || cell.type === "rock" || cell.type === "wood" ||
            Math.round((cell.h - eye) * 1000) >= 0) blocked = true;
      }
    }
    if (blocked) return false;
  }
  return true;
}

function nearby(b, at, side) {
  return b.units.filter((u) => live(u) && u.side === side &&
    u.id !== at.id && distance(u, at) === 1);
}

export function support(b, u, grid = surveyGrid(b)) {
  const friends = nearby(b, u, u.side);
  const cohesive = friends.length > 0;
  const supplied = paved(grid.get(key(u))) ||
    b.land.cells.some((c) => paved(c) && distance(c, u) <= 1) ||
    friends.some((x) => x.type === "medium" && !fatigued(x));
  return { supplied, cohesive };
}

// One exchange model for legal attack, forecast, AI and execution.
// The shot itself always requires sight. A forward spotter can remove the
// cover penalty, but cannot authorize firing through a ridge or woodland.
export function engagement(b, u, enemy) {
  const grid = surveyGrid(b);
  const a = grid.get(key(u)), z = grid.get(key(enemy));
  const ranged = distance(u, enemy) > 1;
  const height = rise(z, a), crest = height > 540;
  const observed = b.units.some((x) => x.side === u.side && live(x) &&
    x.type === "light" && x.id !== u.id &&
    distance(x, enemy) <= (screen(b, x) ? 3 : 2) && sight(b, x, enemy, grid));
  const charged = !ranged && u.type === "heavy" && u.runUp &&
    u.heading && dot(u.heading, offset(u, enemy)) > 0 && height >= -480 &&
    z.type !== "wood";
  const exposed = !ranged && nearby(b, enemy, u.side).some((x) =>
    x.id !== u.id && dot(offset(enemy, x), offset(enemy, u)) < 0);
  const covered = (z.type === "wood" || (ranged && z.type === "farm")) &&
    !observed && !crest;
  const tired = fatigued(u);
  const brace = line(b, enemy) && support(b, enemy, grid).cohesive;
  const adjustment = Number(exposed || (crest && ranged)) - Number(covered || tired);
  const shock = Math.max(0, (charged ? 8 : 0) + (exposed ? 7 : 0) +
    (observed && !covered ? 2 : 0) - (brace ? 4 : 0));
  const note = exposed ? "Flanked" : covered ? "Cover" : tired ? "Tired" :
    crest && ranged ? "High ground" : observed ? "Scouted" :
    u.runUp && !charged ? "No charge" : "";
  return { charge: charged ? 2 : 0, adjustment, shock, note };
}

export function recoverFormation(b, u) {
  const { supplied, cohesive } = support(b, u);
  const rest = !u.moved && !u.acted ? 3 : 1;
  u.fatigue = Math.max(0, (u.fatigue ?? 0) - rest - Number(supplied));
  if (cohesive && !u.acted && u.morale < 80)
    u.morale = Math.min(80, u.morale + 3);
  u.runUp = false;
  u.heading = null;
}

export function positionBonus(b, u, cell) {
  const grid = surveyGrid(b), z = grid.get(key(cell));
  const gained = rise(grid.get(key(u)), z);
  const approach = { ...u, q: cell.q, r: cell.r };
  const firing = u.type === "light" && b.units.some((e) =>
    live(e) && e.side !== u.side && distance(e, cell) === 2 && sight(b, cell, e, grid));
  return Number(gained > 350) * 0.1 + Number(cell.charge) * 0.09 +
    Number(firing) * 0.28 + Number(support(b, approach, grid).cohesive) * 0.08 +
    Number(z.type === "wood" && u.type !== "heavy") * 0.1 -
    Number(cell.fatigue >= 5) * 0.1;
}

// Called once per switch to the defender. Relief recovers the on-field
// garrison, and never appends duplicate units to a restored battle.
export function siegeTurn(b, player) {
  const order = b.investment;
  if (!order) return;
  if (b.turn === 1) player.command = Math.max(1, player.command - order.delay);
  if (b.turn === order.relief) {
    player.supply = Math.min(6, player.supply + 2);
    for (const u of b.units)
      if (u.side === "defender" && u.status === "ready")
        u.morale = Math.min(100, u.morale + 10);
  }
}
