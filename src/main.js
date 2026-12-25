import '@fontsource/marcellus/latin-400.css'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { N, STEPS, SUN, id, xy, shadow, simulate, solve, where, blocked } from './core.js'
import { LEVELS } from './levels.js'
import { at, board, tower, stone, flower, snow, ember, tileMark, colorOf, daylight, ease } from './world.js'
import { sfx, wake, setSound } from './sound.js'

const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion:reduce)').matches
const WORD = ['orange', 'pink', 'amber'], nameOf = (e, i) => e.fast ? 'blue spark' : lv.embers.length > 1 ? `${WORD[i]} ember` : 'ember'
const store = { get: () => { try { return JSON.parse(localStorage.longshadow || '{}') } catch { return {} } }, set: v => { try { localStorage.longshadow = JSON.stringify(v) } catch { /* private window */ } } }
let done = store.get().done || {}, last = store.get().last || 0

// ── scene ──
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true }); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NoToneMapping
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .1, 200), sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight()
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 32 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .025; sun.shadow.radius = 2.5; scene.add(sun, hemi)
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...Array(260)].flatMap((_, i) => [Math.sin(i * 91.7) * 46, -8 + (i * 37 % 100) / 100 * 48, -44]), 3)), new THREE.PointsMaterial({ color: '#fff', size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })); scene.add(stars)
const orbit = new OrbitControls(camera, renderer.domElement); Object.assign(orbit, { enablePan: false, enableDamping: true, minAzimuthAngle: -.7, maxAzimuthAngle: .7, minPolarAngle: .1, maxPolarAngle: 1.12, rotateSpeed: .5 })

let lv = LEVELS[0], index = 0, playing = false, world = null, tiles = [], placed = [], held = null, sel = null, hover = null, focus = 0, clock = 0, running = false, night = 0, sim, usedHints = 0, lastStep = -1, ended = false, dragging = false
const views = [], embers = [], flowers = [], decals = [], fx = []
const quad = new THREE.PlaneGeometry(.93, .93).rotateX(-Math.PI / 2), shade = [...Array(N * N)].map((_, c) => { const o = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ color: '#3b2f86', transparent: true, opacity: 0, depthWrite: false })); o.position.copy(at(c)).setY(.012); o.renderOrder = 1; scene.add(o); return o })
const marks = new THREE.Group(); scene.add(marks); let markKey = '' // what the tower in hand (or selected) shades, step by step
const ghost = {}; for (const h of [1, 2, 3]) { const g = tower(h); g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .72 } }); g.visible = false; scene.add(g); ghost[h] = g }

function fit() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.clearViewOffset(); camera.updateProjectionMatrix()
  const tall = w < h, wide = !playing && !tall, top = h < 520 && w > h && playing ? 46 : playing ? Math.min($('top').offsetHeight + (tall ? 8 : -34), h * .32) : tall ? h * .4 : 30, bottom = h < 520 && w > h && playing ? 22 : playing ? $('dock').offsetHeight + 34 : 40, flat = playing && !tall && h < 520, left = wide ? w * .43 : 0, right = flat ? $('dock').offsetWidth + 12 : 0, side = tall ? 4 : flat ? 10 : 24
  const dir = new THREE.Vector3(0, 1, tall ? .4 : .8).normalize(), out = playing ? embers.filter(m => m.e.start).map(m => m.wait) : [], E = Math.max(3.65, ...out.map(p => Math.abs(p.x) + (tall ? .1 : .5))), F = Math.max(3.6, ...out.map(p => p.z + .75)), B = Math.min(-3.8, ...out.map(p => p.z - .9)), pts = [[-E, 0, B], [E, 0, B], [-E, 0, F], [E, 0, F], [-3.2, -1.5, 3.2], [3.2, -1.5, 3.2], [-3, 1.5, -3], [3, 1.5, -3]]; let y0, y1, d = 6
  for (; d < 120; d += .3) { camera.position.copy(dir).multiplyScalar(d); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); const q = pts.map(p => new THREE.Vector3(...p).project(camera)), ys = q.map(p => (1 - p.y) / 2 * h); y0 = Math.min(...ys); y1 = Math.max(...ys); if (Math.max(...q.map(p => Math.abs(p.x))) * w / 2 <= (w - left - right) / 2 - side && y1 - y0 <= h - top - bottom) break }
  camera.setViewOffset(w, h, (right - left) / 2, (y0 + y1) / 2 - (top + h - bottom) / 2, w, h); orbit.target.set(0, 0, 0); orbit.minDistance = d * .55; orbit.maxDistance = d * 1.2; orbit.update()
}
addEventListener('resize', () => { fit(); drawDial() })

// ── level ──
function load(i) {
  index = i; lv = LEVELS[i]; last = i; store.set({ done, last })
  if (world) { scene.remove(world); world.traverse(o => o.isMesh && !o.userData.keep && o.geometry.dispose()) }
  world = new THREE.Group(); scene.add(world); views.length = embers.length = flowers.length = decals.length = 0; $('labels').textContent = ''
  const b = board(lv); tiles = b.tiles; world.add(b.g)
  for (const s of lv.stones) { const o = stone(s.h); o.position.copy(at(s.cell)); world.add(o) }
  for (const f of lv.flowers) { const o = flower(); o.position.copy(at(f)); world.add(o); flowers.push({ o, cell: f, w: 0 }) }
  for (const c of new Set(lv.embers.map(e => e.path.at(-1)))) { const o = snow(); o.position.copy(at(c)); world.add(o) }
  lv.embers.forEach((e, i) => {
    const o = ember(colorOf(e, i), e.heat); world.add(o); const el = document.createElement('span'); $('labels').append(el)
    // Waits off the board until its start step
    const a = at(e.path[0]), [x, y] = xy(e.path[0]), [bx, by] = xy(e.path[1]), out = a.clone(), off = i && lv.embers.slice(0, i).filter(q => q.path[0] === e.path[0]).length
    if (x === 0 && bx >= x && (bx > x || (y > 0 && y < N - 1))) out.x -= 1; else if (x === N - 1 && (bx < x || (y > 0 && y < N - 1))) out.x += 1; else out.z += y === 0 ? -1 : 1
    if (off) out.x === a.x ? out.x += off * .85 : out.z += off * .85
    embers.push({ o, e, el, wait: innerWidth < innerHeight ? a.clone().lerp(out, out.x !== a.x ? .08 : out.z > a.z ? .95 : .42) : out, size: 1, step: 0 })
  })
  placed = []; held = sel = null; hover = null; clock = 0; running = false; night = 0; usedHints = 0; ended = false; lastStep = -1; focus = 0
  $('name').textContent = `${i + 1}. ${lv.name}`; $('card').hidden = true; if (playing) { $('dock').hidden = $('top').hidden = false }
  $('note').textContent = lv.note || defaultNote(); alert_ = ''; update(); showSteps(); drawPieces(); drawDial(); if (import.meta.env.DEV) window.G = { get s() { return { placed, clock, running, sim, held, index, ended } }, solve: () => solve(lv, 1).sols[0], lv, at: c => screen(at(c)) }
}
const defaultNote = () => `Put out ${lv.embers.length > 1 ? `all ${['', '', 'two', 'three'][lv.embers.length]} embers` : 'the ember'} before the snow${lv.flowers.length ? ', and keep every sunflower in the light' : ''}.`
let alert_ = ''; const say = text => { alert_ = text }
const update = () => { sim = simulate(lv, placed); ended = false }
function showSteps() {
  decals.splice(0).forEach(d => world.remove(d)); const e = lv.embers[focus], color = colorOf(e, focus)
  for (let t = 0; t < STEPS; t++) { const c = where(e, t); if (c < 0) continue; const d = tileMark(String(t + 1), 'step', color); d.position.copy(at(c)).setY(.018); world.add(d); decals.push(d) }
}
// ── what one tower does over the whole day ──
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`, range = a => { const u = [...new Set(a)]; return u.length < 2 ? String(u[0]) : u.at(-1) - u[0] === u.length - 1 ? `${u[0]}\u2013${u.at(-1)}` : u.join(',') }
function effect(cell, h) {
  const cells = new Map(), hits = lv.embers.map(() => []), wilts = []
  for (let t = 0; t < STEPS; t++) for (const c of shadow(cell, h, t)) {
    const m = cells.get(c) ?? cells.set(c, { steps: [], who: new Set(), at: [] }).get(c); m.steps.push(t + 1)
    lv.embers.forEach((e, i) => { if (where(e, t) === c) { m.who.add(i); m.at.push(t + 1); hits[i].push(t + 1) } }); if (lv.flowers.includes(c)) { m.flower = true; wilts.push(t + 1) }
  }
  const got = hits.map((a, i) => a.length ? `${lv.embers.length < 2 ? 'the ember' : lv.embers[i].fast ? 'blue' : WORD[i]} at step${a.length > 1 ? 's' : ''} ${list(a)}` : '').filter(Boolean)
  return { cells, bad: wilts.length > 0, text: wilts.length ? `Wilts a sunflower at step ${wilts[0]}.` : got.length ? `Shades ${got.join(', ')}.` : 'Its shadow never meets an ember here.' }
}
function drawMarks() {
  const cell = held ? (hover !== null && free(hover) ? hover : null) : sel ? sel.cell : null, h = held?.h ?? sel?.h, k = playing && !running && !night && cell !== null ? `${index}:${cell}:${h}` : ''
  if (k === markKey) return marks.now; markKey = k; marks.clear(); marks.now = null; if (!k) return null
  const fx = marks.now = effect(cell, h)
  for (const [c, m] of fx.cells) { const o = m.flower ? tileMark('\u2715', 'bad') : m.who.size ? tileMark(range(m.at), 'hit', [...m.who].map(i => colorOf(lv.embers[i], i)).join()) : tileMark(range(m.steps), 'shade'); o.position.copy(at(c)).setY(.022); marks.add(o) }
  return fx
}
function drawStatus(fx) {
  const left = lv.pieces.length - placed.length - (held ? 1 : 0); let t, bad = false
  if (running) t = `Step ${Math.floor(clock + 1e-6) + 1} of 10`
  else if (alert_) { t = alert_; bad = true } else if (fx) { t = fx.text; bad = fx.bad }
  else if (held) t = hover !== null && !free(hover) ? 'Towers can only stand on empty pink tiles.' : 'Now choose a pink tile.'
  else t = left ? (placed.length ? 'Pick the next tower.' : 'Pick a tower to place.') : 'All towers are placed. Run the day.'
  const el = $('status'); if (el.textContent !== t) el.textContent = t; el.className = bad ? 'bad' : ''
  $('remove').hidden = !sel || running
}
const free = c => c !== null && !blocked(lv).has(c) && !placed.some(p => p.cell === c)
function put(cell) { const v = tower(held.h); v.position.copy(at(cell)); v.userData.born = calm ? 1 : 0; world.add(v); sel = { cell, h: held.h, slot: held.slot, v }; placed.push(sel); held = null; sfx.place(); changed() }
function lift(p) { sel = null; placed.splice(placed.indexOf(p), 1); world.remove(p.v); held = { h: p.h, slot: p.slot }; sfx.lift(); changed() }
function changed() { running = false; $('run').textContent = 'Run the day'; update(); drawPieces(); drawDial(); alert_ = '' }

// ── tray ──
function drawPieces() {
  const box = $('pieces'); if (box.childElementCount !== lv.pieces.length || box.dataset.l !== String(index)) {
    box.dataset.l = index; box.innerHTML = lv.pieces.map((h, i) => `<button type="button" data-i="${i}">${'<i></i>'.repeat(h)}</button>`).join('')
  }
  ;[...box.children].forEach((b, i) => { const used = placed.some(p => p.slot === i), h = held?.slot === i || sel?.slot === i; b.className = h ? 'held' : used ? 'used' : ''; b.setAttribute('aria-pressed', h); b.ariaLabel = `Tower ${lv.pieces[i]} tall, ${h ? 'in hand' : used ? 'placed' : 'ready'}` })
  $('clear').disabled = !placed.length
}
$('pieces').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b || night) return; wake(); const i = +b.dataset.i, p = placed.find(p => p.slot === i)
  alert_ = ''; if (running) stop(); if (held?.slot === i || (p && sel === p)) { held = sel = null; drawPieces(); return }
  if (p) { held = null; sel = p; drawPieces(); return } sel = null; held = { h: lv.pieces[i], slot: i }; sfx.lift(); drawPieces(); b.releasePointerCapture?.(e.pointerId); dragging = { x: e.clientX, y: e.clientY, far: false }
})
$('pieces').addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); const i = +e.target.dataset.i, p = placed.find(p => p.slot === i); if (p) lift(p); held = held?.slot === i && !p ? null : { h: lv.pieces[i], slot: i }; hover ??= [...Array(N * N).keys()].find(free) ?? null; drawPieces() })
addEventListener('pointermove', e => { if (!dragging) return; if (!dragging.far && Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) > 12) { dragging.far = true; if (dragging.p) { if (running) stop(); dragging.home = dragging.p.cell; lift(dragging.p) } } if (dragging.far) hover = cellAt(e, e.pointerType === 'touch' ? 34 : 0) })
function drop(e) {
  if (!dragging) return; const { far, home } = dragging; dragging = false; orbit.enabled = true; if (!far || !held) return
  const c = e ? cellAt(e, e.pointerType === 'touch' ? 34 : 0) : null; if (free(c)) put(c); else if (home !== undefined) put(home); hover = null; drawPieces()
}
addEventListener('pointerup', drop); addEventListener('pointercancel', () => drop(null))

// ── board input ──
const ray = new THREE.Raycaster(), cv = renderer.domElement; let down
function cellAt(e, up = 0) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - (e.clientY - up) / innerHeight * 2), camera); const h = ray.intersectObjects(tiles, false)[0]; return h ? h.object.userData.cell : null }
function pickObj(e) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const h = ray.intersectObjects([...placed.map(p => p.v), ...embers.map(m => m.o.getObjectByName('fire').children[0])], true)[0]; if (!h) return {}; let o = h.object; const m = embers.findIndex(m => m.o.getObjectByName('fire').children[0] === o); if (m >= 0) return { m }; while (o && !placed.some(p => p.v === o)) o = o.parent; return { p: placed.find(p => p.v === o) } }
cv.addEventListener('pointerdown', e => {
  down = e.isPrimary ? [e.clientX, e.clientY] : null; if (!down || !playing || night || held) return
  const p = pickObj(e).p; if (p) { dragging = { x: e.clientX, y: e.clientY, far: false, p }; orbit.enabled = false } // drag a standing tower to move it
}, true)
cv.addEventListener('pointerup', e => {
  if (!down || !playing || night || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return
  const c = cellAt(e), o = pickObj(e); if (running) stop(); alert_ = ''
  const p = o.p ?? placed.find(p => p.cell === c); if (p) { held = null; sel = sel === p ? null : p; drawPieces(); return }
  if (held) { if (free(c)) { put(c); hover = null } else hover = c; return }
  const m = o.m >= 0 ? o.m : embers.findIndex(m => c !== null && where(m.e, Math.round(clock)) === c); if (m >= 0) { sel = null; focus = m; showSteps(); drawPieces(); return }
  if (sel && free(c)) { lift(sel); put(c); return }
  sel = null; drawPieces()
})
$('remove').onclick = () => { if (sel) { lift(sel); held = null; drawPieces() } }
cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || dragging) return; hover = cellAt(e); cv.style.cursor = held ? (free(hover) ? 'pointer' : '') : pickObj(e).p || pickObj(e).m >= 0 ? 'pointer' : '' })
cv.addEventListener('pointerleave', () => { if (!dragging) hover = null })

// ── sundial: one notch per step, each showing the shadow it makes ──
const dialX = (i, w) => 20 + i / (STEPS - 1) * (w - 40), dialY = i => 34 - Math.sin(i / (STEPS - 1) * Math.PI) * 14
function drawDial() {
  const w = $('dial').clientWidth; if (!w) return
  let s = `<svg aria-hidden="true"><path d="M${[...Array(37)].map((_, k) => { const i = k / 4; return `${dialX(i, w).toFixed(1)} ${dialY(i).toFixed(1)}` }).join('L')}" fill="none" stroke="#5a5096" stroke-width="2"/>`
  for (let i = 0; i < STEPS; i++) {
    const x = dialX(i, w), [dx, dy, k] = SUN[i], n = Math.hypot(dx, dy), L = k === 2 ? 19 : 11, ux = dx / n, uy = dy / n, sx = x - ux * L / 2, sy = 82 - uy * L / 2, hit = sim.days[i].hit.map((h, j) => h ? j : -1).filter(j => j >= 0)
    s += `<circle cx="${x}" cy="${dialY(i)}" r="3.5" fill="#bdb4e0"/><text x="${x}" y="61" text-anchor="middle" data-n="${i}">${i + 1}</text>`
    s += `<line x1="${sx}" y1="${sy}" x2="${sx + ux * L}" y2="${sy + uy * L}" stroke="#8f84c9" stroke-width="5" stroke-linecap="round"/><rect x="${sx - 4}" y="${sy - 4}" width="8" height="8" rx="1.5" fill="#5fd0c5"/>`
    hit.forEach((j, q) => { s += `<circle cx="${x + (q - (hit.length - 1) / 2) * 9}" cy="102" r="4" fill="${colorOf(lv.embers[j], j)}"/>` })
  }
  $('dial').innerHTML = s + '<g id="knob"><circle r="17" fill="#ffc24a" opacity=".22"/><circle r="11" fill="#ffc24a"/></g></svg>'; moveKnob()
}
function moveKnob() { const k = $('knob'); if (!k) return; const w = $('dial').clientWidth, t = Math.min(9, ease(clock)); k.setAttribute('transform', `translate(${dialX(t, w)} ${dialY(t)})`); const v = String(Math.floor(clock + .01) + 1); if ($('dial').getAttribute('aria-valuenow') !== v || !k.dataset.v) { $('dial').querySelectorAll('text').forEach((n, i) => n.classList.toggle('on', i + 1 === +v)); $('dial').setAttribute('aria-valuenow', v); k.dataset.v = v; $('dial').setAttribute('aria-valuetext', `Step ${v} of 10`) } }
let scrub = false, target = null
const toStep = e => { const r = $('dial').getBoundingClientRect(); return Math.max(0, Math.min(9, Math.round((e.clientX - r.left - 20) / (r.width - 40) * 9))) }
const seek = t => { stop(); target = t }
$('dial').addEventListener('pointerdown', e => { if (night) return; wake(); scrub = true; $('dial').setPointerCapture(e.pointerId); seek(toStep(e)) })
$('dial').addEventListener('pointermove', e => { if (scrub) target = toStep(e) }); for (const n of ['pointerup', 'pointercancel']) $('dial').addEventListener(n, () => { scrub = false })
$('dial').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d && !night) { e.preventDefault(); e.stopPropagation(); seek(Math.max(0, Math.min(9, (target ?? Math.round(clock)) + d))) } })
addEventListener('keydown', e => {
  if (!playing || night || $('picker').open || $('guide').open) return
  if (e.key === 'Escape') { held = sel = null; drawPieces() }
  const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
  if (d && held) { const [x, y] = xy(hover ?? 24); hover = id(Math.max(0, Math.min(N - 1, x + d[0])), Math.max(0, Math.min(N - 1, y + d[1]))); e.preventDefault() }
  if (e.key === 'Enter' && held && free(hover) && document.activeElement?.id !== 'run' && !e.defaultPrevented) { put(hover); hover = null; e.preventDefault() }
})

// ── running the day ──
function stop() { running = false; $('run').textContent = 'Run the day' }
$('run').onclick = () => { wake(); if (running) { stop(); target = Math.round(clock); return } held = sel = null; target = null; clock = 0; lastStep = -1; ended = false; running = true; $('run').textContent = 'Stop'; drawPieces(); alert_ = '' }
$('clear').onclick = () => { while (placed.length) world.remove(placed.pop().v); held = sel = null; changed() }
$('hint').onclick = () => {
  const S = solve(lv).sols, good = s => placed.filter(p => s.some(q => q.cell === p.cell && q.h === p.h)).length, best = S.sort((a, b) => good(b) - good(a))[0]
  const q = best.find(q => !placed.some(p => p.cell === q.cell && p.h === q.h)); if (!q) { sel = held = null; drawPieces(); return }
  const wrong = p => !best.some(b => b.cell === p.cell && b.h === p.h), cut = p => { placed.splice(placed.indexOf(p), 1); world.remove(p.v) }
  const there = placed.find(p => p.cell === q.cell); if (there) cut(there)
  let slot = lv.pieces.findIndex((h, i) => h === q.h && !placed.some(p => p.slot === i)); if (slot < 0) { const p = placed.find(p => p.h === q.h && wrong(p)); slot = p.slot; cut(p) }
  held = { h: q.h, slot }; put(q.cell); usedHints++
}
function onStep(t) {
  const d = sim.days[t], before = t ? sim.days[t - 1].wilted.length : 0; sfx.step(t)
  embers.forEach((m, i) => { if (!d.hit[i]) return; const p = at(where(m.e, t)); puff(p, d.heat[i] ? 5 : 14); d.heat[i] ? sfx.cool() : sfx.out() })
  if (!running) return
  const a = sim.arrived.findIndex(x => x === t); let msg
  if (d.wilted.length > before) msg = `A sunflower lost its light at step ${t + 1}. Drag the sun to look around.`
  else if (a >= 0) msg = `The ${nameOf(lv.embers[a], a)} reached the snow at step ${t + 1} with ${d.heat[a]} heat left.`
  if (msg) { stop(); clock = t; target = null; say(msg); sfx.bad() } else if (t === 9 || (sim.won && d.heat.every(h => !h) && t === 9)) win()
}
function win() {
  if (!sim.won) return; stop(); ended = true; night = .001; sfx.win(); done[index] = Math.min(done[index] ?? 99, usedHints); store.set({ done, last: Math.min(LEVELS.length - 1, index + 1) })
  const end = index === LEVELS.length - 1, all = Object.keys(done).length
  $('card').innerHTML = `<h2>Nightfall</h2><p>${end ? `The last snow is safe. You have solved ${all} of ${LEVELS.length} puzzles.` : usedHints ? `The snow holds, with ${usedHints} hint${usedHints > 1 ? 's' : ''}.` : 'The snow holds.'}</p><button type="button">${end ? 'Choose a level' : 'Next level'}</button>`
  setTimeout(() => { $('dock').hidden = true; $('card').hidden = false; const b = $('card').querySelector('button'); b.onclick = () => { if (end) openPicker(); else { load(index + 1); fit() } }; b.focus({ preventScroll: true }) }, 1100)
}
function puff(p, n) { for (let i = 0; i < n; i++) { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true })); o.position.copy(p).add(new THREE.Vector3((Math.random() - .5) * .3, .35, (Math.random() - .5) * .3)); scene.add(o); fx.push({ o, t: 0, v: new THREE.Vector3((Math.random() - .5) * .5, .7 + Math.random() * .6, (Math.random() - .5) * .5) }) } }

// ── level list ──
function openPicker() { $('picker').querySelector('ol').innerHTML = LEVELS.map((l, i) => `<li><button type="button" data-i="${i}" class="${i in done ? 'done' : ''}" aria-label="Level ${i + 1}, ${l.name}${i in done ? ', solved' : ''}"><b>${i + 1}</b>${l.name}</button></li>`).join(''); $('picker').showModal() }
$('levels').onclick = openPicker; $('help').onclick = () => $('guide').showModal(); $('gotit').onclick = () => $('guide').close(); $('shut').onclick = () => $('picker').close()
$('picker').querySelector('ol').onclick = e => { const b = e.target.closest('button'); if (b) { $('picker').close(); load(+b.dataset.i); fit() } }
let sound = true; $('sound').onclick = () => { sound = !sound; setSound(sound); $('sound').textContent = sound ? 'Sound on' : 'Sound off' }
$('begin').onclick = () => { wake(); playing = true; $('cover').hidden = true; $('top').hidden = $('dock').hidden = false; load(last); fit(); drawDial() }

// ── frame ──
const V = new THREE.Vector3(); function screen(p) { V.copy(p).project(camera); return [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight] }
let prev = performance.now()
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ms - prev) / 1000), now = ms / 1000; prev = ms
  if (!playing) clock = calm ? 1 : (now * .55) % 9.6 > 9 ? 9 : (now * .55) % 9.6
  else if (running) clock = Math.min(9, clock + dt * 1.15)
  else if (target !== null) { const d = target - clock, v = dt * Math.max(3, Math.abs(d) * 7); clock = Math.abs(d) <= v ? target : clock + Math.sign(d) * v; if (clock === target) target = null }
  const step = Math.min(9, Math.floor(clock + 1e-6)), shown = Math.round(ease(clock)); if (playing && step !== lastStep) { const was = lastStep; lastStep = step; if (running) onStep(step); else if (was >= 0) sfx.step(step) }
  if (night) night = Math.min(1, night + dt * .7)
  const light = daylight(night ? 9 + night : clock, sun, hemi, $('sky')); stars.material.opacity = night
  const dark = sim.days[shown].dark; shade.forEach((o, c) => { const a = dark.has(c) && !night ? .2 : 0; o.material.opacity += (a - o.material.opacity) * Math.min(1, dt * 14); o.visible = o.material.opacity > .01 })
  const showing = held && playing && hover !== null && free(hover) ? hover : null, fxNow = drawMarks()
  for (const h in ghost) { ghost[h].visible = showing !== null && held.h === +h; if (ghost[h].visible) ghost[h].position.copy(at(showing)) }
  for (const p of placed) { const u = p.v.userData; u.born = Math.min(1, u.born + dt * 5); const k = u.born; p.v.scale.set(1, k < 1 ? k * (1.3 - .3 * k) : 1, 1) }
  const E = ease(clock), i0 = Math.floor(E), f = E - i0
  embers.forEach((m, i) => {
    const pos = t => { const w = where(m.e, t); return w === -1 ? m.wait : w === -2 ? at(m.e.path.at(-1)) : at(w) }, heat = sim.days[step].heat[i], deadAt = sim.out[i], dead = heat === 0
    const a = pos(dead ? deadAt : i0), b = pos(dead ? deadAt : Math.min(9, i0 + 1)); m.o.position.lerpVectors(a, b, dead ? 0 : f); if (!dead && !calm) m.o.position.y = Math.sin(f * Math.PI) * .22
    const waiting = clock < m.e.start - .4, gone = where(m.e, step) === -2 && !dead, fire = m.o.getObjectByName('fire'), want = dead ? 0 : waiting ? .62 : .62 + .38 * heat / m.e.heat; m.size += (want - m.size) * Math.min(1, dt * 9)
    fire.visible = m.size > .03; const fl = calm ? 0 : Math.sin(now * 9 + i * 2) * .05; fire.rotation.x = innerWidth < innerHeight ? -.75 : -.3; fire.scale.set(m.size * (1 - fl), m.size * (1 + fl * 1.6), m.size * (1 - fl)); m.o.getObjectByName('coal').visible = dead && !gone
    const pips = m.o.getObjectByName('pips'); pips.visible = !dead && playing; pips.quaternion.copy(camera.quaternion); for (let k = 0; k < m.e.heat; k++) pips.children[k * 2 + 1].visible = k < heat; pips.position.y = .32 + m.size * .66; pips.position.z = innerWidth < innerHeight ? -.42 : 0; pips.scale.setScalar(innerWidth < innerHeight ? 1.25 : 1)
    const lab = playing && waiting && m.e.start > 0 && !night; m.el.hidden = !lab; if (lab) { const txt = `Step ${m.e.start + 1}`; if (m.el.textContent !== txt) m.el.textContent = txt; const [x, y] = screen(V.copy(m.o.position).setY(-.05)), w = m.el.offsetWidth; m.el.style.transform = `translate(${Math.max(4, Math.min(innerWidth - w - 4, x - w / 2))}px,${y + 8}px)` }
  })
  const wilt = sim.days[step].wilted; for (const q of flowers) { const w = wilt.includes(q.cell) ? 1 : 0; q.w += (w - q.w) * Math.min(1, dt * 6); const h = q.o.getObjectByName('head'); h.lookAt(q.o.position.x + light.x * 3, 3.2, q.o.position.z + 4); h.position.y = .56 - q.w * .26; h.rotateX(q.w * 1.1); q.o.rotation.z = q.w * .35; h.scale.setScalar(1.1 - q.w * .3) }
  decals.forEach(d => { d.visible = playing && !night && !markKey })
  for (let i = fx.length; i--;) { const p = fx[i]; p.t += dt; p.o.position.addScaledVector(p.v, dt); p.o.scale.setScalar(1 + p.t * 2.5); p.o.material.opacity = .8 * (1 - p.t / .9); if (p.t > .9) { scene.remove(p.o); p.o.geometry.dispose(); p.o.material.dispose(); fx.splice(i, 1) } }
  if (playing) { moveKnob(); drawStatus(fxNow) } orbit.update(); renderer.render(scene, camera)
}
{ const resume = last; load(3); for (const q of solve(lv, 1).sols[0]) { held = { h: q.h, slot: 0 }; put(q.cell) } last = resume; store.set({ done, last }) } // the cover plays a solved day
document.fonts.ready.then(() => { fit(); showSteps() }); fit(); requestAnimationFrame(frame)
