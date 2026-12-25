'use strict';
// Unpacks pictures into texture layers beside the game, so that the page can build the city in the meantime. Runs as a worker, see TEX.job in js/textures.js.
// An old browser without a canvas for workers does the same work in the page.
importScripts('textures.js' + self.location.search);
self.onmessage = async e => { const { job, big } = e.data; try { const o = await TEX.jobs[job](big); postMessage(o, o.data.map(d => d.buffer)); } catch (x) { postMessage({ err: String(x) }); } };
