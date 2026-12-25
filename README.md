# Raincheck

A small sci-fi first person shooter that runs in the browser. Fight over a capture zone that moves around a rainy neon block. Play against bots or with up to 8 people through an invite link.

- One player hosts from their own browser and the others connect directly to it (WebRTC). When the host closes the tab, the match ends.
- Everything is static files: open `index.html` through any web server.
- Two maps: Neon block (`shared/map.js`), streets in the rain, and High roofs (`shared/roofs.js`), towers above the clouds with edges to fall from. `shared/maps.js` swaps between them.
- Two ways to play: Capture zone, everyone for themselves, and Core run, two teams of four carrying a core into each other's gate.
- Most things can be shot to pieces: barrels, cars, crates, glass, signs, lamps, concrete walls slab by slab, and containers that hang over the streets. The host keeps score of what is broken, so it looks the same for everyone.
- Four weapons, grenades, dash, sprint and climbing. Three kills in one life arm an orbital strike. Points add up to levels on your device and unlock weapon paints.
- Keyboard and mouse, controllers and touch all work. On a phone, add the page to the Home Screen to play without browser bars.
- `shared/` holds the map, movement, weapons and match rules. `js/` holds rendering, sound, networking and menus. The lighting in `assets/` is precomputed for this map.

Uses three.js and PeerJS, both MIT licensed. The sounds are CC0 recordings and the music is CC0 too, see `assets/SOUNDS.md`. The surfaces are CC0 photo scans, see `assets/tex/SOURCES.md`.
