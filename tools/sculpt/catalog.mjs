// Run from Node before opening the Blender stage. The same recipes supply
// the game and the native modeling scene, down to each material and hinge.
import { masonry } from "../../cavalry-of-rome/imperium/model-towns.mjs";
import { foundry } from "../../cavalry-of-rome/imperium/model-troops.mjs";
import {
  landscape,
  insignia,
} from "../../cavalry-of-rome/imperium/model-world.mjs";
import { mapFor } from "../../cavalry-of-rome/imperium/war.mjs";
import { catalog } from "../../cavalry-of-rome/imperium/model-craft.mjs";
const climate = mapFor(0);
const recipes = {
  ...masonry(climate),
  ...foundry(climate),
  ...landscape(climate),
  ...insignia(climate),
};
const models = Object.entries(recipes).map(([id, parts]) => {
  const [family, n] = id.split("-"),
    variant = Number(n ?? 0);
  return { id, parts, family, variant, title: catalog[family][variant] };
});
if (models.length !== 83) throw Error("Expected the full commander catalog");
process.stdout.write(JSON.stringify(models));
