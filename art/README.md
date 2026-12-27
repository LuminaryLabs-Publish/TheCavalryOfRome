# The Cavalry of Rome · Blender master

[Open the native gallery](Miniatures.blend) · [Inspect the lancer as glTF](WingLancer.glb) · [Review the 83 silhouettes](../review/sculpt/gallery.jpg)

![Nine tree silhouettes rendered in Blender](../review/sculpt/trees.png)

Each of the 83 named collections in the gallery contains a root and its editable meshes. The root spaces the models for inspection. The game supplies placement, yaw, scale and joint transforms at runtime. Select an object in Blender and use the dot on the number pad to frame it. Material Preview shows the base palette. The live game adds climate color, local surface grain, the eight-band light ramp and projected ink.

## Source and runtime

| Content | Variants | Construction |
| --- | ---: | --- |
| Towns | 32 | Tile courses, stones, arches, capitals, canopies, kilns, domes and defenses |
| Soldiers and mounts | 24 | Sectional horse body, bridle, tack, mane, hoof bands, folded capes, helmet and armor details |
| Oak, pine and cypress | 9 | Flared bases, asymmetric limbs, individual crown pads and tapered boughs |
| Fields, rocks, ships, bridges and standards | 18 | Crop rows, stone fractures, oars, bridge joints, curved cloth and modeled finials |

The catalog follows the part order of the Nexus 0.0.7 atelier. Local X, Y, Z in the game map to X, −Z, Y in Blender. Each vertex has a zero-based integer `part` attribute for the recipe and a `shade` multiplier. The part controls the hinge, tint, material response and ink. Edit geometry in Edit Mode. Keep the attributes, group names and origin. Apply object transforms and modifiers before exporting. Painting a different Blender material alone will leave the live climate palette unchanged. Change the source recipes for palette or skeleton changes.

## Regeneration

Use Blender 4.3.2 and Node from the repository root. These commands write to a separate build directory. Full regeneration builds new assets from the procedural modeling scripts. Preserve any hand edits in the master by using the second command group for re-export.

```sh
mkdir -p build/studio
node tools/sculpt/catalog.mjs > build/studio/catalog.json
blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/sculpt/studio.py -- build/studio/catalog.json build/studio
```

Re-export the edited gallery with the catalog generated above. Compare an untouched re-export to the shipped file to check reproducibility.

```sh
blender -b -t 4 art/Miniatures.blend --python-exit-code 1 -P tools/sculpt/rebake.py -- build/studio/catalog.json build/edited
cmp build/edited/hero.nmb cavalry-of-rome/imperium/meshes/hero.nmb
```

The native file contains the high-detail models. The lighter tiers are separately modeled by the same scripts. Maintain the three levels together when changing proportions. Review outputs before copying the new master to `art/` and the three mesh archives to `cavalry-of-rome/imperium/meshes/`. Only that last directory ships to the browser.

## Review in Blender

The Luminary Blender Kit 0.0.13 review used the native scene, a second saved copy, Cycles views and a scene inspection. For the isolated officer proof, pass `proof` after the output directory to the full regeneration command. The two orthographic cameras look toward (0, 0, 1.15) from (3, −4, 2.2) and (6, −0.6, 1.55) at scales 3.43 and 3.48. Export the 11 officer meshes together for a GLB check. Open the GLB in an empty scene and count the meshes.

To stage the exact tree lineup, run the command below. For the review use an orthographic camera at (0, −8, 3) looking at (0, 0, 1) with a width of 17.6, a 2160 × 482 frame and 12 samples.

```sh
blender -b -t 4 art/Miniatures.blend --python-exit-code 1 -P tools/sculpt/tree_study.py -- build/study
```

## Mesh archives

`CR01` is this game's little-endian mesh format. After gzip decompression the first four bytes identify the version and the next four give the UTF-8 directory size. Each model entry stores a relative byte offset, vertex count and triangle count. Each 11-byte vertex stores three signed 16-bit position components at 8192 steps per game unit, three signed 8-bit normal components scaled by 127, one part byte and a shade byte scaled by 150. Three unsigned 16-bit indices follow per triangle. The decoder checks the directory and range of the mesh data. A failed download can fall back to regular detail or the original factory primitives.

| Level | Models | Total triangles across the catalog | Compressed bytes |
| --- | ---: | ---: | ---: |
| Hero | 83 | 527,270 | 4,314,265 |
| Play | 83 | 104,908 | 761,212 |
| Distant trees | 9 | 1,398 | 11,431 |

The title and ending use hero meshes. The map and field prioritize structures and formations above 1.58× zoom. Returning below 1.34× restores regular geometry. Small trees keep their simpler branches and thin outlines at a distance. Devices under sustained load can lower the render scale and disable shadow maps. The browser tests use software graphics. Profile on target hardware for frame time and thermal behavior.
