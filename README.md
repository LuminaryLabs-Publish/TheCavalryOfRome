# The Cavalry of Rome

Command a Roman cavalry wing across the original 18 × 18 km valley. Scout a ridge on horseback, march to a settlement and fight a turn-based battle on the ground you just crossed.

![The Sabine Road from the valley overlook](review/valley/overlook.jpg)

[Play on GitHub Pages](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Blender source](art/Miniatures.blend) · [Model gallery](review/sculpt/gallery.jpg) · [Tree study](review/sculpt/trees.png) · [Close view of the Sabine Road](review/sculpt/sabine-close.jpg)

From the overlook, select **Ride** or press **R** to scout on horseback. Start at Tibur, follow the road into another theater or turn off the road and explore. **Atlas** sets a bearing. Ride with WASD, the arrows or the touch stick. Drag to look around. Press **Shift** to gallop and **Escape** to return to command. Scouting costs no supplies. **Engage** at an open flag starts a turn-based battle.

Open Tibur’s gold flag to see the slope, road and obstacles before you commit. In **Camp → Provinces** you can escort the grain trade, repair roads and negotiate passage. At a capital, open its flag to choose siege terms.

Select **Endless frontier** to start an independent expedition. A completed Roman campaign can send its four most experienced surviving formations into a new war. Settle by treaty or conquest, follow a border road, return to towns that remember you, or retire. Export the expedition from its save menu. The Roman campaign keeps its own slot.

[Part 1 controls and validation](PART1.md) · [Earlier world builds](WORLD.md) · [Tibur](review/world/tibur.jpg) · [Frontier](review/world/front-start.jpg) · [Treaty](review/world/front-treaty.jpg)

Before your first march, open the [War council](review/command/webgpu-council.jpg). Guard the grain carts to regain supply after a victory with a surviving legion, or race ahead for extra Command in Wedge battles. The first march locks your choice for that theater. You can also march without a standing order.

Select the cavalry and point to a destination to see their route. Double chevrons mark a charge. In the 3D view, press **I** or use the crosshair to [inspect the selected formation](review/command/webgpu-inspection.jpg). Use it again to return to the overview.

Start the static host with `cd cavalry-of-rome && npm start`. Run `npm test` in that directory. See [the production plan](plan.md) and [the active spine](.agent/cavalry-of-rome-spine-v1.0.0.jsonl).

[Modeling guide](art/README.md) · [Controls](cavalry-of-rome/README.md) · [Review evidence](REVIEW.md) · [Engine coverage](DOMAINS.md)

The campaign has twelve chapters, ten contested provinces in each and two difficulty settings. The road to the capital opens when you reach an adjacent province and earn enough seals. Veteran formations recover strength after a win. If a chapter is lost you can retry without replaying previous chapters. Progress stays in the current browser.
