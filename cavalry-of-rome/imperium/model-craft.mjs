// Every model faces +Z and sits at y=0. Dimensions are full extents. Part
// hinges are shared local coordinates so bands and rivets follow the parent.
// LOD 0 is structural, 1 is secondary form and 2 is the inspection layer.
export const catalog = Object.freeze({
  granary: ["Twin silos", "Raised barn", "Grain court", "Ramp store"],
  foundry: ["Double flue", "Kiln yard", "Iron shed", "Bronze furnace"],
  market: ["Spice stalls", "Fish market", "Silk square", "Portico"],
  watch: ["Gate watch", "Beacon tower", "Signal pair", "Timber outpost"],
  city: ["Citadel", "Basilica town", "Arena district", "Acropolis"],
  fort: ["Castra", "Oval palisade", "Twin gate", "Border keep"],
  temple: ["Doric shrine", "Rotunda", "Oracle", "Twin shrines"],
  villa: ["Farmstead", "Peristyle", "Winery", "Hill house"],
  ship: ["Trireme", "Merchantman", "Dispatch cutter"],
  rome: ["Aquila", "Laurel", "Lightning bolt"],
  enemy: ["Forked sun", "Horned moon", "Long star"],
  attackerheavy: [
    "Consular guard",
    "Wing lancer",
    "Veteran rider",
    "Eagle escort",
  ],
  defenderheavy: [
    "Cataphract",
    "Hill outrider",
    "Horse noble",
    "Mounted guard",
  ],
  attackermedium: ["Hastatus", "Centurion", "Praetorian", "Triarius"],
  defendermedium: ["Spear guard", "Axeman", "Household guard", "Pikeman"],
  attackerlight: ["Velite", "Auxiliary bow", "Slinger", "Scout"],
  defenderlight: ["Hunter", "Composite bow", "Hill slinger", "Javelin guard"],
  pine: ["Alpine fir", "Stone pine", "Wind cut"],
  oak: ["Crown oak", "Forked oak", "Low oak"],
  cypress: ["Needle", "Twins", "Leaning spire"],
  rock: ["Cleft", "Terrace", "Scree"],
  field: ["Wheat strips", "Vines", "Orchard"],
  bridge: ["Planked", "Stone arch", "Covered"],
});
export const variantCount = (id) => catalog[id]?.length ?? 0;
export const variantId = (id, v) => (v ? id + "-" + v : id);
export function family(builders) {
  const models = {};
  for (const [id, build] of Object.entries(builders)) {
    for (let v = 0; v < variantCount(id); v++) {
      const m = craft();
      build(m, v);
      models[variantId(id, v)] = m.parts;
    }
  }
  return models;
}
export const gild = "#ffcf62",
  brass = "#c78c41",
  iron = "#617078",
  dark = "#2d2832",
  hide = "#734635",
  wood = "#774633",
  timber = "#543126",
  sail = "#f7e7b9",
  red = "#cb3432",
  blue = "#2484b1";
function craft() {
  const parts = [];
  let rig,
    pivot,
    detail = 0,
    finish = "stone";
  const add =
    (shape) =>
    (c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) => {
      const part = { shape, c, x, y, z, w, h, d, rz, rx, ry, finish, detail };
      if (rig) {
        part.rig = rig;
        part.pivot = pivot;
      }
      parts.push(part);
    };
  const api = {
    parts,
    box: add("box"),
    pole: add("pole"),
    orb: add("ball"),
    stone: add("stone"),
    cone: add("spire"),
    gable: add("gable"),
    taper: add("taper"),
    use(surface, tier = 0) {
      finish = surface;
      detail = tier;
      return api;
    },
    hinge(name, point) {
      rig = name;
      pivot = point;
      return api;
    },
    // Cylinder between explicit endpoints. Rotate its Y axis about Z, then X.
    rod(c, [x, y, z], [a, b, d], r, kind = "pole") {
      const dx = a - x,
        dy = b - y,
        dz = d - z;
      const yz = Math.hypot(dy, dz),
        len = Math.hypot(dx, yz);
      if (!(len > 0)) throw Error("Zero length attachment");
      api[kind](
        c,
        (x + a) / 2,
        (y + b) / 2,
        (z + d) / 2,
        r,
        len,
        r,
        Math.atan2(-dx, yz),
        Math.atan2(dz, dy),
      );
    },
  };
  return api;
}
