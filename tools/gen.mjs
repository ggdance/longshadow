import { writeFileSync, mkdirSync } from 'node:fs'
import { N, id, xy, solve, simulate, where, shadow } from '../src/core.js'
const [, , slot, secs = '45', seed = '0'] = process.argv
// Recipe for each tier: ember count, heat, towers, flowers, stones, whether there is a fast spark
const SPEC = {
  a: { e: 1, heat: [2, 2], pieces: [[2], [1]], fl: [0, 1], st: 0, max: 3 },
  b: { e: 1, heat: [3, 4], pieces: [[1, 1], [2, 1]], fl: [1, 2], st: 0, max: 2 },
  c: { e: 2, heat: [2, 3], pieces: [[2, 1], [2, 2]], fl: [2, 3], st: 0, max: 1 },
  d: { e: 2, heat: [3, 4], pieces: [[2, 1, 1], [2, 2, 1]], fl: [2, 4], st: 1, max: 1 },
  e: { e: 2, heat: [2, 4], pieces: [[2, 1, 1], [3, 1, 1], [2, 2, 1]], fl: [2, 4], st: 1, max: 1, fast: 1 },
  f: { e: 3, heat: [2, 4], pieces: [[2, 2, 1], [3, 2, 1], [2, 1, 1]], fl: [2, 4], st: 1, max: 1 },
  g: { e: 3, heat: [3, 4], pieces: [[2, 2, 1, 1], [3, 2, 1, 1]], fl: [3, 5], st: 1, max: 1, fast: 1 },
  h: { e: 3, heat: [3, 5], pieces: [[3, 2, 1, 1], [2, 2, 1, 1], [3, 2, 2, 1]], fl: [2, 4], st: 2, max: 1, fast: 1 }
}[slot]
let s = 1009 * (slot.charCodeAt(0)) + 7 + 7919 * +seed; const R = () => (s = s * 48271 % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = a => a[Math.floor(R() * a.length)]
const D = [[1, 0], [-1, 0], [0, 1], [0, -1]]
function path(min, max, taken = new Set(), endAt = null) {
  for (let tr = 0; tr < 60; tr++) {
    const side = ri(0, 3), k = ri(0, N - 1); let p = [[[0, k], [N - 1, k], [k, 0], [k, N - 1]][side]], used = new Set([id(...p[0])]), dir = null
    if (taken.has(id(...p[0]))) continue
    while (p.length < max) {
      const [x, y] = p.at(-1), o = D.map(d => [x + d[0], y + d[1], d]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !used.has(id(a, b)) && D.filter(q => used.has(id(a + q[0], b + q[1])) && a + q[0] >= 0 && a + q[0] < N).length < 2)
      if (!o.length) break
      const same = o.find(q => q[2] === dir), n = same && R() < .6 ? same : pick(o); dir = n[2]; p.push([n[0], n[1]]); used.add(id(n[0], n[1]))
      if (endAt !== null && id(n[0], n[1]) === endAt) break
    }
    const c = p.map(q => id(...q)); if (c.length < min) continue
    if (endAt !== null) { if (c.at(-1) === endAt && !c.slice(0, -1).some(q => q === endAt)) return c; continue }
    if (new Set(c.map(q => Math.floor(q / N))).size < 3 || new Set(c.map(q => q % N)).size < 3) continue
    return c
  }
}
const LIM = 'gh'.includes(slot) ? 1500 : 400
const found = [], end = Date.now() + secs * 1000; let tried = 0
while (Date.now() < end) {
  tried++
  const p1 = path(7, 9); if (!p1) continue
  const embers = []
  for (let i = 0; i < SPEC.e; i++) {
    const p = i === 0 || R() < .45 ? p1 : path(6, 9, new Set(p1), p1.at(-1)); if (!p) break
    const fast = !!SPEC.fast && i === SPEC.e - 1, st = ri(0, 9 - Math.ceil((p.length - 1) / (fast ? 2 : 1))); embers.push({ path: p, start: st, heat: ri(...SPEC.heat), ...(fast && { fast }) })
  }
  if (embers.length < SPEC.e || new Set(embers.map(e => e.path[0] + ':' + e.start)).size < SPEC.e) continue
  if (embers.some(e => e.path.slice(0, -1).includes(p1.at(-1)))) continue
  const used = new Set(embers.flatMap(e => e.path)), free = [...Array(N * N).keys()].filter(c => !used.has(c)), take = () => free.splice(Math.floor(R() * free.length), 1)[0]
  if (free.length < 24) continue
  const lv = { embers, flowers: [], stones: [], pieces: pick(SPEC.pieces) }
  for (let i = 0; i < SPEC.st; i++) lv.stones.push({ cell: take(), h: ri(1, 2) })
  // Pick a random answer first, set heat and plant flowers to fit it, then check it is the only solution
  const ans = lv.pieces.map(h => ({ cell: take(), h })); const sim = simulate({ ...lv, embers: embers.map(e => ({ ...e, heat: 99 })) }, ans)
  const hits = embers.map((_, i) => sim.days.filter(d => d.hit[i]).length); if (hits.some(h => h < SPEC.heat[0])) continue
  embers.forEach((e, i) => { e.heat = Math.min(hits[i], 5) })
  const dark = new Set(sim.days.flatMap(d => [...d.dark])), ok = free.filter(c => !dark.has(c)); const nf = ri(...SPEC.fl); if (ok.length < nf) continue
  for (let i = 0; i < nf; i++) { // Put each flower where it rules out the most false solutions
    let best = null, bs = 1e9
    for (let k = 0; k < 4; k++) { const c = pick(ok); if (lv.flowers.includes(c)) continue; const n = solve({ ...lv, flowers: [...lv.flowers, c] }, LIM).sols.length; if (n < bs) { bs = n; best = c } }
    if (best === null) break; lv.flowers.push(best); if (bs <= SPEC.max && i + 1 >= SPEC.fl[0]) break
  }
  if (lv.flowers.length < SPEC.fl[0] || solve(lv, SPEC.max + 1).sols.length > SPEC.max) continue
  // Every flower has to matter: removing it should allow more solutions
  lv.flowers = lv.flowers.filter(f => SPEC.max > 1 || solve({ ...lv, flowers: lv.flowers.filter(g => g !== f) }, 2).sols.length > 1)
  const r = solve(lv); if (!r.sols.length || r.sols.length > SPEC.max || ('cdefgh'.includes(slot) && !lv.flowers.length)) continue
  const share = r.sols[0].filter(p => embers.filter((e, i) => { for (let t = 0; t < 10; t++) { const w = where(e, t); if (w >= 0 && shadow(p.cell, p.h, t).includes(w)) return true } }).length > 1).length
  const two = new Set(embers.map(e => e.path[0])).size
  found.push({ score: Math.log10(r.space) * 2 + Math.log10(r.near + 1) * 1.5 + share + two * .8 + Math.min(3, lv.flowers.length) * .9, space: r.space, near: r.near, n: r.sols.length, share, lv })
}
found.sort((a, b) => b.score - a.score); mkdirSync(new URL('./out', import.meta.url), { recursive: true })
writeFileSync(new URL(`./out/${slot}${seed}.json`, import.meta.url), JSON.stringify((slot === 'a' ? [...found.filter(f => f.lv.flowers.length).slice(0, 30), ...found.filter(f => !f.lv.flowers.length).slice(0, 60)] : found.slice(0, 12))))
console.log(slot, 'tried', tried, 'found', found.length, found.slice(0, 3).map(f => `score ${f.score.toFixed(1)} space ${f.space} near ${f.near} sols ${f.n} share ${f.share} fl ${f.lv.flowers.length}`).join(' | '))
