# The Cavalry of Rome

Command a Roman cavalry wing across a branching campaign. Win ground on a strategic map and fight for it in turn-based hex encounters.

![The officer on the ridge above Tibur](review/sculpt/lookout.jpg)

[Play on GitHub Pages](https://luminarylabs-publish.github.io/TheCavalryOfRome/) · [Blender source](art/Miniatures.blend) · [Model gallery](review/sculpt/gallery.jpg) · [Tree study](review/sculpt/trees.png) · [Close view of the Sabine Road](review/sculpt/sabine-close.jpg)

The new campaign miniatures use Blender geometry with the original ink and eight-band shading. Press + three times to see the detailed roofs, groves, standards and cavalry. Use the center camera control to return to the overview.

Start the static host with `cd cavalry-of-rome && npm start`. Run `npm test` in that directory. See [the production plan](plan.md) and [the active spine](.agent/cavalry-of-rome-spine-v0.0.1.jsonl).

[Modeling guide](art/README.md) · [Controls](cavalry-of-rome/README.md) · [Review evidence](REVIEW.md) · [Engine coverage](DOMAINS.md)

The campaign has twelve chapters, ten contested provinces in each and two difficulty settings. The road to the capital opens when you reach an adjacent province and earn enough seals. Veteran formations recover strength after a win. If a chapter is lost you can retry without replaying previous chapters. Progress stays in the current browser.
