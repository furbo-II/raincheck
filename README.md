# Raincheck

A small sci-fi first person shooter that runs in the browser. Fight over a capture zone that moves around a rainy neon block. Play against bots or with up to 8 people through an invite link.

- One player hosts from their own browser and the others connect directly to it (WebRTC). When the host closes the tab, the match ends.
- Everything is static files: open `index.html` through any web server.
- `shared/` holds the map, movement, weapons and match rules. `js/` holds rendering, sound, networking and menus. The lighting in `assets/` is precomputed for this map.

Uses three.js and PeerJS, both MIT licensed.
