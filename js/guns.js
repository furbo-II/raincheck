'use strict';
// The weapons in your own hands, close up: sculpted, with their surface baked into pictures by dev/tools/figures/guns.py. They have the parts, grips and sights of the plain ones in js/models.js,
// which other players carry, which draw the small icons, and which you hold until these files have arrived.
{
const VS = `attribute vec2 aT; attribute float aPart; uniform mat4 uP[16]; varying vec3 vW,vN,vT;
void main(){ mat4 P=modelMatrix*uP[int(aPart+.5)]; vec4 w=P*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(P)*normal); vN.y*=uFlip; vT=vec3(aT,7.); gl_Position=projectionMatrix*viewMatrix*w; }`;
const GLOW = [[1, .44, .12], [1, .44, .12], [.16, .72, 1], [1, .30, .07]].map(c => new THREE.Vector3(...c)); // colour of the lamps: rifle, shotgun, railgun, plasma launcher
const swap = (s, a, b) => { if (!s.includes(a)) console.warn('weapon shader: missing', a); return s.replaceAll(a, b); };
const shader = () => { let s = GFX.nearFS(GFX.FIG.FS); s = swap(s, 'uniform vec4 uEdge;', 'uniform vec4 uEdge; uniform float uLay,uHeat; uniform vec3 uGlow;'); s = swap(s, 'vec3 t=vec3(vT.xy,floor(vT.z+.5)); vec4 A=texture(uFA,t),M=texture(uFB,t);', 'vec3 t=vec3(vT.xy,7.); vec4 A=texture(uFA,vec3(t.xy,uLay)),M=texture(uFB,vec3(t.xy,uLay));');
  s = swap(s, 'uDye[2],smoothstep(.09,.20,al.g)*step(t.z,7.5)', 'uTint*.62+.02,smoothstep(.09,.20,al.g)*(1.-smoothstep(.2,.6,met))'); // the finish of the weapon colours its bright panels
  s = swap(s, 'float ro=M.z,met=M.w;', 'al*=1.-.92*smoothstep(.06,.30,A.a); float ro=M.z,met=M.w;'); // lamps are dark glass, so their own colour carries
  s = swap(s, 'L=L*1.8+.04;', 'L=L*2.3+vec3(.085,.095,.11); al=al*1.2+.022;'); // it fills a third of the picture, so black paint must still show its shape in a dark street
  return swap(s, 'neon*(1.5+1.2*far)', '(A.r>A.g*2.?vec3(2.,.12,.06):uGlow)*(1.1+1.6*uHeat)'); };
const load = async () => {
  const v = typeof window.V === 'undefined' ? '' : '?v=' + window.V, small = matchMedia('(pointer: coarse)').matches ? 1 : 0, [buf, tex] = await Promise.all([fetch('assets/guns/guns.bin' + v).then(r => r.arrayBuffer()), TEX.job('guns', THREE.ClampToEdgeWrapping, big => big ? 8 : 4)]);
  const n = new Uint32Array(buf, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = (T, i) => new T(buf, 4 + n + h.off[i][0], h.off[i][1]), pos = at(Int16Array, 0), uv = at(Uint16Array, 1), idx = at(Uint16Array, 2), nor = at(Int8Array, 3), part = at(Uint8Array, 4);
  return { tex, geo: h.guns.map(({ v: [a, m], i }) => { const g = new THREE.BufferGeometry(), P = new Float32Array(m * 3), [f, l] = i[small]; for (let k = 0; k < m * 3; k++) P[k] = pos[a * 3 + k] / 24000; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(a * 4, (a + m) * 4), 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(uv.slice(a * 2, (a + m) * 2), 2, true)); g.setAttribute('aPart', new THREE.BufferAttribute(part.slice(a, a + m), 1)); g.setIndex(new THREE.BufferAttribute(idx.slice(f, f + l), 1)); return g; }) };
};
// m: the material the plain weapons use. The new ones share its numbers, so whoever moves or lights the old ones moves and lights these too
GFX.fineGuns = async (m, use) => {
  try {
    const { tex, geo } = await load(), fs = GFX.COMMON + shader(), base = Object.assign(GFX.FIG.uniforms(), GFX.U, m.uniforms, { uFA: { value: tex[0] }, uFB: { value: tex[1] }, uFeet: { value: -99 } });
    const mat = geo.map((g, i) => new THREE.ShaderMaterial({ uniforms: Object.assign({}, base, { uLay: { value: i }, uGlow: { value: GLOW[i] } }), vertexShader: GFX.COMMON + VS, fragmentShader: fs })), S = new THREE.Scene(); S.add(new THREE.Mesh(geo[0], mat[0])); GFX.r.compile(S, GFX.vcam); tex.forEach(t => GFX.r.initTexture(t)); await new Promise(q => setTimeout(q, 300)); use(geo, mat); GFX.fine = 1;
  } catch (e) { console.warn('weapons', e); }
};
}
