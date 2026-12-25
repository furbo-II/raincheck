# Developer files

The game itself is plain static files in the folder above. Nothing here is loaded by the game.

First run `ln -sfn .. dev/public` from the repository root. The tests and the baker expect the game at `dev/public`. The link is ignored by git, because a link to its own parent would break the page build.

- `node dev/test/nav.js`, `bots.js 1`, `feel.js`, `deadends.js`, `traps.js`, `zones.js`, `life.js`, `hops.js` (how often bots jump), `adapt.js`: rules, automatic picture quality, movement and bots, no browser.
- `node dev/test/play.js /tmp/out 2,6`: plays in headless Chromium and saves pictures. `phone.js /tmp/out` does so with real touch events, `keys.js` checks every key and mouse button.
- `breaks.js`, `nade.js`, `strike.js`: breakable things, grenades and the orbital strike. `film.js`: opening flight and podium. `long.js`: short matches one after another, watching errors and memory.
- `start.js`: how long loading takes over a slow line and what is downloaded when; `start.js touch` for a phone, `MBIT=20`, `CPU=2`, `LIST=1`. `cost.js` (or `cost.js touch`): what each part of the picture costs. Pictures are unpacked beside the page in `js/unpack.js`, in the page where that is not possible.
- `trailer.js`: repeatable film shots, see the top of the file. `trailer.js scene NAME out` films a directed scene from `test/shots.js` (bots as actors, see `test/stage.js`); add a step such as 12 for a quick small look.
- `node dev/test/online.js 2 10`: one host and two guests over WebRTC. Needs the `peer` package in `/tmp/ps/node_modules`.
- `node dev/test/lost.js`: what happens online when a phone sleeps, a line breaks, the connection service goes or the host leaves. Needs the same package.
- `node dev/test/safari.js out.png 8`: the game in the engine of Safari, on Linux. See the top of the file for the two packages it needs.
- `node dev/tools/menu.js 0` and `1`: renew the pictures behind the start menu while the game loads, after the street there has changed.
- `MODE=core node dev/test/lag.js 3 25`: the same with a slow, lossy connection, a late guest, a guest that vanishes and a host that closes the tab. `soak.js 1 60`: bot matches without a browser, reports broken numbers, bots that hang, quick deaths after a spawn and what each weapon does.
- `dev/tools/bake.sh 2`: rebuilds `assets/baked.js`: light on every surface, its main direction, probes for moving things and the light in the air. Signs, lamps and strips get their real-world colours in `shared/maps.js`; how strongly they shine is in `dev/tools/dump.js`. `faces.js` in `dev/test` takes pictures of bots up close. Needed after any change to `shared/map.js` or `shared/faces.js`.
- `MAP=1` in front of any test or of `bake.sh` picks the second map. `falls.js` counts falls and leaps there, `views.js` takes pictures from fixed places.

## People

`js/figures.js` draws every player and bot: skinned models on one skeleton of 26 bones. Steps are recorded motion (walk, jog, run, backwards) mixed by speed; feet stay where they stand, both hands reach for the weapon, the upper body aims. A death turns the joints into weights on strings, see `fall` and `wreck`. The third argument of `GFX.Robot` is the look, a number of bit groups, see `OUTFIT`.

Models, motion and pictures in `assets/fig` are built by `dev/tools/figures`: set `FIG` to a folder with clones of the two repositories named in `assets/fig/SOURCES.md` (`microsoft-rocketbox`, `mesh2motion-app`), dump the listed avatars and motion files with Blender 4 (`blender -b --factory-startup -P dump.py -- $FIG/dump mesh=NAME=file.fbx anim=rb_NAME=file.fbx anim=mm_NAME=file.glb`), then run, in this order, `skins.py` (forms for the plates to follow), `bake.py gear`, `bake.py droid`, `cape0.py`, `cape.py` (in Blender) and `build.py`. The metal arm, helmets, plates and the whole droid are shaped in code as distance functions (`sdf.py`, `gear.py`, `droid.py`). The spider tank is made the same way: `tank.py` (about five minutes, needs `skins.pkl` from `skins.py`), then `tankpack.py assets/tank`; it is drawn and moved by `js/tank.js`. Needs xatlas, scikit-image, numpy, scipy, Pillow and meshoptimizer.

The weapons in your own hands (`assets/guns`, drawn by js/guns.js) need nothing downloaded: in `dev/tools/figures` run `FIG=folder python3 guns.py 2048` (about ten minutes on four cores; `guns.py 512 03` makes a quick draft of the first and last weapon), then `FIG=folder python3 gunpack.py ../../../assets/guns`. Grip, sight height and moving parts must stay where js/models.js has them (`GFX.SIGHT`, part numbers), because hands and reloads are placed by those.

## The city around the maps

- `js/skyline.js`: towers, elevated roads with moving lights and the giant figure of light. `PLAN` holds what each map gets: height of the ground, places of the roads and the figure, and `clear`, the corridors that stay free so the figure can be seen. The windows are drawn by the shader and blurred by how large a pixel is, so far towers don't flicker.
- `js/flats.js`: what hangs on the houses: window cages, washing, tin roofs, pipes, signs on steel arms, boards on the roofs (`TOPS`), wires, marks of rust and rain. Nothing here can be touched, so it is only drawn, and the lowest picture quality leaves it out.
- Colours of signs: `NEON`, `BOX`, `BOARD` in `shared/maps.js`. Only three neon colours, and most signs are painted boards or lit boxes. A sign is a cell of `assets/signs.webp`; `dev/tools/signs.js` lists them.
- `python3 dev/tools/figure.py <folder>` rebuilds `assets/figure.js`. Sources and licences: `assets/SOURCES.md`.

## Sound

`js/audio.js` places sounds in the world, `assets/sounds.js` holds them. `python3 dev/tools/sounds.py <folder>` rebuilds the file from CC0 recordings: the folder needs the npm packages `@adatechnology/game-audio@0.16.10`, `game-sound-effects@0.2.5` and `@fastmotion/sfx@0.7.0`, each fetched with `npm pack` and unpacked into `_adatechnology_game-audio`, `game-sound-effects` and `_fastmotion_sfx`. It refuses recordings from the first package that are not CC0. Needs Python with numpy, scipy, librosa and soundfile, and ffmpeg.

`python3 dev/tools/music.py <folder>` masters the four music loops from the .flac files on the pages in `assets/SOUNDS.md` into `assets/music`. The game fetches them only when needed. The rules for which track plays are in `cue` in `js/audio.js`: the fight track needs hits you give or take, stays 38 to 77 seconds and always plays in the last 45.

`node dev/test/sound.js out.wav match 25 0` records what a player hears in a match with weapon 0, `play` records single sounds. `MUS=.5` in front adds the music and lists when the tracks change.

## Core run

The gates stay shut until `LOCK` seconds after a new core was first picked up, so the other team can always get to the carrier in time.

Two teams, one core. `shared/core.js` holds the rules and what bots aim for, `js/corerun.js` everything you see and hear of it; `Room` only calls its hooks (`o.mode === 'core'`). A map needs `core` (x, y, z) and two `gates`; gate 0 belongs to cyan. Optional in `core`: `tough`, the share of damage that reaches a carrier, and `wait`, seconds until each team comes back, to even out a map whose sides are not alike. `node dev/test/core.js 1 10` plays matches between bots and prints goals for each side; it takes about 100 goals to tell a real lean from chance. `MODE=core` works with play.js, phone.js and online.js.
