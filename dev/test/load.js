// Loads the rules, bots and maps into Node. MAP=1 picks another map.
for (const f of ['map', 'breaks', 'sim', 'nav', 'core', 'boss', 'room', 'faces', 'maps', 'roofs']) { const p = require('path').join(__dirname, '../public/shared', f + '.js'); if (require('fs').existsSync(p)) require(p); }
useMap(+(process.env.MAP || 0));
