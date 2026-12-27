# Rebuild the browser dependencies

Use the public LuminaryLabs-Dev/NexusEngine branch 0.0.7 pinned to ca2a2584b3d173b245a11101ecf7abd0c8fd968b as a sibling folder called engine. Its release constants still say 0.0.5. Install three@0.185.0 and esbuild@0.25.12 in the build environment. From the project root put the esbuild executable on PATH and run `sh tools/bundle.sh`. The optional configured-scene host is external and never opened. The campaign installs its own game services and uses the engine Sequence API. The checked-in bundles and accompanying licenses allow the static host to work without npm downloads or CDN scripts.

The original instrumental march is a 46-second Sound composition rendered to MP3 for browser playback. Runtime effect cues use Web Audio.
