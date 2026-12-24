'use strict';
// How players reach a match. A link has send(message), onmsg(message), onclose(reason) and close().
// Local: the room runs in this page. Host: same, plus friends over WebRTC. Guest: talks to a host's page.
const NET = { V: 8, room: null, code: null, prefix: 'raincheck-v1-' };
{
const S = SIM.STATE;
// ---- compact binary for the two messages that are sent many times a second
const encS = m => { const b = new ArrayBuffer(46 + (m.c ? 25 : 0) + m.bk.length + m.ps.length * 15 + (m.me ? S.length * 4 + 4 : 0)), d = new DataView(b); let o = 0; const u8 = v => { d.setUint8(o, v); o++; }, i16 = v => { d.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(v)))); o += 2; }, f = v => { d.setFloat32(o, v); o += 4; }; u8(1); d.setFloat64(o, m.t); o += 8; d.setUint32(o, m.ack); o += 4; u8(m.hp); u8(m.sh); f(m.ov); f(m.resp); u8(m.z.i); u8(m.z.n + 1); f(m.z.t); u8(m.z.s); i16(m.z.o); d.setUint32(o, m.pk); o += 4; u8(m.bk.length); for (const v of m.bk) u8(v); u8(m.c ? 1 : 0); if (m.c) { const c = m.c; u8(c.st); f(c.x); f(c.y); f(c.z); i16(c.by); f(c.t); f(c.o); u8(c.g[0]); u8(c.g[1]); } u8(m.ps.length); u8(m.me ? 1 : 0); for (const p of m.ps) { i16(p.id); i16(p.x * 100); i16(p.y * 100); i16(p.z * 100); i16(p.a * 1e4); i16(p.p * 1e4); u8(p.w); u8(p.f); o++; } if (m.me) { for (const k of S) f(m.me[k]); for (const a of m.me.ammo) u8(a); } return b; };
const decS = b => { const d = new DataView(b); let o = 1; const u8 = () => d.getUint8(o++), i16 = () => { o += 2; return d.getInt16(o - 2); }, f = () => { o += 4; return d.getFloat32(o - 4); }; const m = { k: 's', t: d.getFloat64(o) }; o += 8; m.ack = d.getUint32(o); o += 4; m.hp = u8(); m.sh = u8(); m.ov = f(); m.resp = f(); m.z = { i: u8(), n: u8() - 1, t: f(), s: u8(), o: i16() }; m.pk = d.getUint32(o); o += 4; m.bk = new Uint8Array(u8()); for (let i = 0; i < m.bk.length; i++) m.bk[i] = u8(); m.c = u8() ? { st: u8(), x: f(), y: f(), z: f(), by: i16(), t: f(), o: f(), g: [u8(), u8()] } : null; const n = u8(), me = u8(); m.ps = []; for (let i = 0; i < n; i++) { m.ps.push({ id: i16(), x: i16() / 100, y: i16() / 100, z: i16() / 100, a: i16() / 1e4, p: i16() / 1e4, w: u8(), f: u8() }); o++; } if (me) { m.me = { ammo: [] }; for (const k of S) m.me[k] = f(); for (let i = 0; i < 4; i++) m.me.ammo.push(u8()); } return m; };
const encI = c => { const d = new DataView(new ArrayBuffer(2 + c.length * 25)); d.setUint8(0, 2); d.setUint8(1, c.length); c.forEach((q, i) => { const o = 2 + i * 25; d.setUint32(o, q.seq); d.setUint16(o + 4, q.b); d.setFloat32(o + 6, q.yaw); d.setFloat32(o + 10, q.pitch); d.setUint8(o + 14, q.w); d.setFloat64(o + 15, q.t); d.setUint16(o + 23, q.m || 0); }); return d.buffer; };
const decI = b => { const d = new DataView(b), n = Math.min(d.getUint8(1), 16), c = []; if (d.byteLength < 2 + n * 25) return []; for (let i = 0; i < n; i++) { const o = 2 + i * 25; c.push({ seq: d.getUint32(o), b: d.getUint16(o + 4), yaw: d.getFloat32(o + 6), pitch: d.getFloat32(o + 10), w: d.getUint8(o + 14), t: d.getFloat64(o + 15), m: d.getUint16(o + 23) }); } return c; };
NET.codec = { encS, decS, encI, decI };

const makeHost = opts => {
  const peers = new Map(), link = { local: true, onmsg() { }, onclose() { } }; let mine = 0, q = [];
  const room = NET.room = new Room((id, m) => { if (id === mine || !mine && m.k === 'welcome') q.push(m); else peers.get(id)?.out(m); }, opts);
  link.join = name => { mine = room.join(name); }; link.send = m => { if (m.k === 'in') room.input(mine, m.c); };
  link.update = dt => { room.update(dt); link.flush(); }; link.flush = () => { const l = q; q = []; for (const m of l) link.onmsg(m); }; link.peers = peers; link.room = room; link.close = () => { for (const p of peers.values()) p.kick('The host closed the match'); NET.peer?.destroy(); NET.peer = NET.room = NET.code = null; };
  return link;
};
NET.local = opts => makeHost(opts);

// ---- WebRTC through PeerJS
const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the connection library')); document.head.append(s); });
const CFG = () => ({ debug: 0, ...(NET.server || {}) });
const fast = (conn, onmsg) => { let ch = null; try { ch = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); ch.binaryType = 'arraybuffer'; ch.onmessage = e => onmsg(e.data); } catch { } return b => { if (ch && ch.readyState === 'open') { if (ch.bufferedAmount < 60000) ch.send(b); } else if (conn.open) conn.send(b); }; };
const buf = d => d instanceof ArrayBuffer ? d : ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : null;
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(5)), v => A[v % A.length]).join(''); };
NET.host = async opts => {
  await lib(); const link = makeHost(opts), room = link.room; let code;
  const open = () => new Promise((ok, no) => { code = newCode(); const p = new Peer(NET.prefix + code, CFG()); const t = setTimeout(() => { p.destroy(); no(new Error('The connection service did not answer. Try again in a moment.')); }, 12000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { if (!p.open) { clearTimeout(t); p.destroy(); no(e.type === 'unavailable-id' ? Object.assign(new Error('taken'), { again: 1 }) : new Error('Could not reach the connection service (' + e.type + ').')); } }); p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch { } }, 2000); }); });
  let peer; for (let i = 0; ; i++) try { peer = await open(); break; } catch (e) { if (!e.again || i > 3) { link.close(); throw e; } }
  NET.peer = peer; NET.code = link.code = code;
  peer.on('connection', conn => {
    let id = 0, n = 0, last = performance.now(); const dead = why => { if (id) { link.peers.delete(id); room.leave(id); id = 0; } clearInterval(iv); }; const iv = setInterval(() => { if (performance.now() - last > 9000) { dead(); conn.close(); } }, 2000);
    const got = d => { last = performance.now(); if (typeof d === 'string') { if (d.length > 400) return; let m; try { m = JSON.parse(d); } catch { return; } if (m.k === 'map') conn.send(JSON.stringify({ k: 'map', v: NET.V, i: room.o.map })); else if (m.k === 'join' && !id) { if (m.v !== NET.V) { conn.send(JSON.stringify({ k: 'no', s: 'This match runs a different version. Reload the page and try again.' })); return; } const P = { out: x => { if (x.k === 's') send(encS(x)); else if (conn.open) conn.send(JSON.stringify(x)); }, kick: s => { try { conn.send(JSON.stringify({ k: 'no', s })); setTimeout(() => conn.close(), 200); } catch { } } }; const wait = []; const real = P.out; P.out = x => wait.push(x); const next = room.nid; link.peers.set(next, P); id = room.join(m.name); if (id !== next) { link.peers.delete(next); if (id) link.peers.set(id, P); } P.out = real; if (!id) { conn.send(JSON.stringify({ k: 'no', s: 'This match is full (8 players).' })); return; } wait.forEach(real); } else if (m.k === 'pi') conn.send(JSON.stringify({ k: 'po', n: m.n })); else if (m.k === 'bye') { dead(); conn.close(); } } else { const b = buf(d); if (b && id && b.byteLength > 2 && new Uint8Array(b)[0] === 2) { if (++n > 0) room.input(id, decI(b)); } } };
    let send = () => { }; conn.on('open', () => { send = fast(conn, got); }); conn.on('data', got); conn.on('close', () => dead()); conn.on('error', () => dead());
  });
  return link;
};
NET.join = async (code, name) => {
  await lib(); code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 5) throw new Error('A match code has five letters or digits.');
  const link = { onmsg() { }, onclose() { }, code, ping: 0, update() { }, join() { } }; const peer = NET.peer = new Peer(CFG());
  const conn = await new Promise((ok, no) => { const t = setTimeout(() => { peer.destroy(); no(new Error('No direct connection could be made. A strict network or VPN on either side can cause this.')); }, 16000); const bad = m => { clearTimeout(t); peer.destroy(); no(new Error(m)); }; peer.on('error', e => bad(e.type === 'peer-unavailable' ? 'No match with that code. Check it, or ask your friend whether the match is still open.' : 'Could not connect (' + e.type + ').')); peer.on('open', () => { const c = peer.connect(NET.prefix + code, { reliable: true, serialization: 'raw' }); c.on('open', () => { clearTimeout(t); ok(c); }); c.on('error', () => bad('Could not connect to the host.')); }); });
  let gotMap = () => { }, closed = false, last = performance.now(); const end = s => { if (closed) return; closed = true; gotMap({ err: s }); clearInterval(iv); peer.destroy(); link.onclose(s); };
  const got = d => { last = performance.now(); if (typeof d === 'string') { let m; try { m = JSON.parse(d); } catch { return; } if (m.k === 'po') { const r = performance.now() - m.n; link.ping = link.ping ? link.ping * .7 + r * .3 : r; } else if (m.k === 'no') end(m.s); else if (m.k === 'map') gotMap(m); else link.onmsg(m); } else { const b = buf(d); if (b && new Uint8Array(b)[0] === 1) link.onmsg(decS(b)); } };
  const send = fast(conn, got); conn.on('data', got); conn.on('close', () => end('The host left, so the match is over.')); conn.on('error', () => end('The connection was lost.'));
  const iv = setInterval(() => { if (conn.open) conn.send(JSON.stringify({ k: 'pi', n: performance.now() })); if (performance.now() - last > 8000) end('The connection was lost.'); }, 1000);
  link.send = m => { if (m.k === 'in') send(encI(m.c)); }; link.close = () => { closed = true; clearInterval(iv); try { conn.send(JSON.stringify({ k: 'bye' })); } catch { } setTimeout(() => peer.destroy(), 150); }; // ask which map the host plays, so it can be loaded before joining
  const m = await new Promise(ok => { gotMap = ok; setTimeout(() => ok({ v: 0 }), 6000); conn.send(JSON.stringify({ k: 'map' })); }); gotMap = () => { };
  if (m.err || m.v !== NET.V || !MAPS[m.i]) { link.close(); throw new Error(m.err || 'This match runs a different version. Reload the page and try again.'); } link.map = m.i;
  link.hello = () => conn.send(JSON.stringify({ k: 'join', name, v: NET.V })); return link;
};
}
