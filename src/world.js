import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { N, SUN, xy } from './core.js'
const cache = {}, C = THREE.Color
export const mat = (color, o = {}) => cache[color + JSON.stringify(o)] ??= new THREE.MeshStandardMaterial({ color, roughness: .85, flatShading: true, ...o })
export const m3 = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o }
export const at = c => { const [x, y] = xy(c); return new THREE.Vector3(x - (N - 1) / 2, 0, y - (N - 1) / 2) }
export const EMBER = ['#ff6a22', '#ff3d73', '#ffb424'], SPARK = '#2fc4ff'
export const colorOf = (e, i) => e.fast ? SPARK : EMBER[i]
export const height = h => .6 * (h + .45)
const tileGeo = new RoundedBoxGeometry(.965, .34, .965, 3, .05)
export function board(lv) {
  const g = new THREE.Group(), path = new Set(lv.embers.flatMap(e => e.path)), tiles = []
  for (let c = 0; c < N * N; c++) {
    const p = at(c), k = (c * 7919 % 13) / 13, col = path.has(c) ? '#fff3ea' : ['#eccbd6', '#efd0d8', '#e9c6d4'][Math.floor(k * 3)]
    const t = m3(tileGeo, mat(col, { flatShading: false }), p.x, -.17, p.z); t.userData.cell = c; tiles.push(t); g.add(t)
  }
  // Salt layers: the rock strata under the board
  ;[['#c98fab', 7.02, .34, -.5], ['#9d6b9c', 6.8, .42, -.88], ['#6f4d8a', 6.35, .5, -1.32]].forEach(([c, w, h, y]) => g.add(m3(new RoundedBoxGeometry(w, h, w, 3, .09), mat(c, { flatShading: false }), 0, y, 0)))
  return { g, tiles }
}
export function tower(h) {
  const g = new THREE.Group(), H = height(h), cap = .3, w = .3
  for (let i = 0; i < h; i++) { const s = (H - cap) / h, r0 = w + .1 - i * .025, b = m3(new THREE.CylinderGeometry(r0 - .03, r0, s - .035, 4), mat(i % 2 ? '#2c8c8c' : '#1d6f78'), 0, s * i + s / 2, 0); b.rotation.y = Math.PI / 4; g.add(b) }
  const c = m3(new THREE.ConeGeometry(w + .06, cap, 4), mat('#ffc24a', { metalness: .25, roughness: .4 }), 0, H - cap / 2, 0); c.rotation.y = Math.PI / 4; g.add(c); return g
}
export function stone(h) {
  const g = new THREE.Group(), H = height(h), b = m3(new THREE.CylinderGeometry(.24, .4, H, 6, h + 1), mat('#8d86a6'), 0, H / 2, 0), p = b.geometry.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(y) < H / 2 - .01) p.setX(i, p.getX(i) + Math.sin(y * 9 + h) * .05) }
  b.geometry.computeVertexNormals(); g.add(b); return g
}
export function flower() {
  const g = new THREE.Group(), head = new THREE.Group(), stem = m3(new THREE.CylinderGeometry(.03, .045, .5, 5), mat('#3f8f5a'), 0, .25, 0)
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, p = m3(new THREE.SphereGeometry(.1, 5, 4), mat('#ffc928', { emissive: '#7a4a00', emissiveIntensity: .35 }), Math.cos(a) * .19, Math.sin(a) * .19, 0); p.scale.set(1.15, .62, .35); p.rotation.z = a; head.add(p) }
  const eye = m3(new THREE.SphereGeometry(.13, 8, 6), mat('#6b3b22'), 0, 0, .02); eye.scale.z = .5; head.add(eye); head.position.y = .56; head.scale.setScalar(1.1); head.name = 'head'
  const leaf = s => { const l = m3(new THREE.SphereGeometry(.12, 5, 4), mat('#4da468'), s * .13, .2, 0); l.scale.set(1.2, .25, .6); l.rotation.z = s * .5; return l }
  g.add(stem, head, leaf(1), leaf(-1)); g.traverse(o => { o.castShadow = false }); return g // only towers and stones may cast shadows
}
export function snow() {
  const g = new THREE.Group(), w = mat('#ffffff', { emissive: '#9fc4ff', emissiveIntensity: .18 })
  for (const [x, z, r] of [[0, 0, .34], [.22, .14, .22], [-.23, .1, .24], [.08, -.24, .2], [-.12, .26, .17]]) { const b = m3(new THREE.IcosahedronGeometry(r, 1), w, x, r * .45, z, false); g.add(b) }
  return g
}
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.35, 'rgba(255,255,255,.32)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })()
const drop = new THREE.LatheGeometry([[0, 0], [.13, .03], [.21, .13], [.2, .25], [.12, .4], [.045, .54], [0, .66]].map(p => new THREE.Vector2(...p)), 9)
export function ember(color, heat) {
  const g = new THREE.Group(), fire = new THREE.Group()
  const out = new THREE.Mesh(drop, new THREE.MeshBasicMaterial({ color })), core = new THREE.Mesh(drop, new THREE.MeshBasicMaterial({ color: new C(color).lerp(new C('#fff6d0'), .75) })); core.scale.setScalar(.56); core.position.set(0, .07, .13)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55 })); glow.scale.setScalar(1.5); glow.position.y = .28
  fire.add(out, core, glow); fire.name = 'fire'; g.add(fire)
  const coal = m3(new THREE.DodecahedronGeometry(.15), mat('#3a3357'), 0, .1, 0, false); coal.visible = false; coal.name = 'coal'; g.add(coal)
  const pips = new THREE.Group(); pips.name = 'pips'; pips.position.y = .92
  for (let i = 0; i < heat; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(.068, 14), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true })), o = new THREE.Mesh(new THREE.CircleGeometry(.1, 14), new THREE.MeshBasicMaterial({ color: '#211b47', depthTest: false, transparent: true })); const x = (i - (heat - 1) / 2) * .2; o.position.x = p.position.x = x; p.position.z = .001; o.renderOrder = 8; p.renderOrder = 9; pips.add(o, p) }
  g.add(pips); return g
}
// One look per meaning: 'step' = where an ember stands, 'shade' = when the shadow is here, 'hit' = both at once, 'bad' = on a sunflower
const marks = {}, markGeo = new THREE.PlaneGeometry(.93, .93).rotateX(-Math.PI / 2)
export function tileMark(text, kind, color = '') {
  const m = marks[text + kind + color] ??= (() => {
    const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), box = (p, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(p, p, 160 - 2 * p, 160 - 2 * p, r); g.fill() }
    if (kind === 'step') { g.strokeStyle = color; g.lineWidth = 9; g.beginPath(); g.arc(80, 80, 46, 0, 7); g.stroke() }
    if (kind === 'shade') box(4, 12, 'rgba(59,47,134,.62)'); if (kind === 'bad') box(4, 12, 'rgba(214,20,62,.9)')
    if (kind === 'hit') { box(2, 14, '#211b47'); const cs = color.split(','), f = g.createLinearGradient(13, 13, 147, 147); cs.forEach((q, i) => { f.addColorStop(i / cs.length, q); f.addColorStop((i + 1) / cs.length, q) }); box(13, 9, f) }
    const size = kind === 'step' ? 56 : text.length > 3 ? 56 : text.length > 2 ? 64 : 76
    g.font = `800 ${size}px "Hanken Grotesk Variable",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = kind === 'shade' || kind === 'bad' ? '#fff' : '#211b47'; g.fillText(text, 80, 85)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })
  })()
  const o = new THREE.Mesh(markGeo, m); o.renderOrder = 2; o.userData.keep = true; return o
}
// ── Daylight. At every step the sun direction matches the grid shadows exactly ──
const vec = SUN.map(([dx, dy, k]) => new THREE.Vector3(-dx, k === 2 ? .325 : .6, -dy)) // drop per tile, so shadow tips land on tile edges
const key = [[0, '#ffb68c', 4.6, '#a9b0ee', 2.1], [1.5, '#ffdcb8', 4.6, '#bcc6f4', 2.2], [4.5, '#fff6e6', 4.7, '#c6d6fb', 2.3], [7.5, '#ffd3a0', 4.6, '#bdb2f0', 2.1], [9, '#ff9a72', 4.5, '#9a8be0', 1.9], [10, '#8fa2ff', .9, '#5a54a8', 1.7]]
const skies = [[0, '#5a6db3', '#f7b7a3'], [1.5, '#4a80b8', '#f6d9c8'], [4.5, '#2f7cae', '#c9ebee'], [7.5, '#5169ad', '#f8d2ac'], [9, '#4d3f8c', '#f58d78'], [10, '#14122f', '#3f3878']]
const mix = (tab, t, n) => { let i = 0; while (i < tab.length - 2 && t > tab[i + 1][0]) i++; const a = tab[i], b = tab[i + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return a.slice(1).map((v, j) => typeof v === 'number' ? v + (b[j + 1] - v) * k : new C(v).lerp(new C(b[j + 1]), k)) }
export const ease = t => { const i = Math.floor(t + 1e-6), f = t - i; return i + (f < .35 ? 0 : (k => k * k * (3 - 2 * k))((f - .35) / .65)) }
export function daylight(t, sun, hemi, sky) {
  const e = Math.min(9, ease(Math.min(9, t))), i = Math.min(8, Math.floor(e)), v = vec[i].clone().normalize().lerp(vec[i + 1].clone().normalize(), e - i).normalize()
  sun.position.copy(v).multiplyScalar(16); const [c, p, h, q] = mix(key, t); sun.color.copy(c); sun.intensity = p; hemi.color.copy(h).lerp(new C('#fff'), .35); hemi.groundColor.set('#b18fc0'); hemi.intensity = q
  const [a, b] = mix(skies, t); sky.style.background = `linear-gradient(#${a.getHexString()},#${a.clone().lerp(b, .5).getHexString()} 45%,#${b.getHexString()})`; return v
}
