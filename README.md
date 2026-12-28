# The Cavalry of Rome

Command a Roman cavalry wing across a branching campaign. Win ground on a strategic map and fight for it in turn-based hex encounters.

![A charge preview on the road to Tibur](review/command/webgpu-advance.jpg)

[Play on GitHub Pages](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Blender source](art/Miniatures.blend) · [Model gallery](review/sculpt/gallery.jpg) · [Tree study](review/sculpt/trees.png) · [Close view of the Sabine Road](review/sculpt/sabine-close.jpg)

Before your first march, open the [War council](review/command/webgpu-council.jpg). Guard the grain carts to regain supply after a victory with a surviving legion, or race ahead for extra Command in Wedge battles. The first march locks your choice for that theater. You can also march without a standing order.

Select the cavalry and point to a destination to see their route. Double chevrons mark a charge. In the 3D view, press **I** or use the crosshair to [inspect the selected formation](review/command/webgpu-inspection.jpg). Use it again to return to the overview.

Start the static host with `cd cavalry-of-rome && npm start`. Run `npm test` in that directory. See [the production plan](plan.md) and [the active spine](.agent/cavalry-of-rome-spine-v1.0.0.jsonl).

[Modeling guide](art/README.md) · [Controls](cavalry-of-rome/README.md) · [Review evidence](REVIEW.md) · [Engine coverage](DOMAINS.md)

The campaign has twelve chapters, ten contested provinces in each and two difficulty settings. The road to the capital opens when you reach an adjacent province and earn enough seals. Veteran formations recover strength after a win. If a chapter is lost you can retry without replaying previous chapters. Progress stays in the current browser.
