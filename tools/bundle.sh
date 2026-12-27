#!/bin/sh
set -eu
# Run at repository root with esbuild 0.25.12, three 0.185.0 and the pinned engine sibling.
for module in runtime graphics; do
  esbuild tools/$module.mjs --format=esm --platform=browser --bundle --external:nexusengine/kits/simulation/configured-scene-runtime --minify --outfile=cavalry-of-rome/vendor/$module.mjs
done
