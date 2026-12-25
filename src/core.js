// Pure rules. A day has 10 steps; the shadow turns every two steps and is twice as long at dawn and dusk.
export const N = 7, STEPS = 10
export const SUN = [[1, 0, 2], [1, 0, 1], [1, 1, 1], [1, 1, 1], [0, 1, 1], [0, 1, 1], [-1, 1, 1], [-1, 1, 1], [-1, 0, 1], [-1, 0, 2]]
export const id = (x, y) => y * N + x
export const xy = c => [c % N, Math.floor(c / N)]
export function shadow(cell, h, t) {
  const [x, y] = xy(cell), [dx, dy, k] = SUN[t], out = []
  for (let i = 1; i <= h * k; i++) { const a = x + dx * i, b = y + dy * i; if (a < 0 || b < 0 || a >= N || b >= N) break; out.push(id(a, b)) }
  return out
}
// Where an ember stands at step t: a cell, or -1 before it enters, or -2 once it is at the snow
export function where(e, t) {
  if (t < e.start) return -1
  const i = (t - e.start) * (e.fast ? 2 : 1)
  return i >= e.path.length - 1 ? -2 : e.path[i]
}
const flowersHit = (lv, towers, t) => { const s = new Set(towers.flatMap(p => shadow(p.cell, p.h, t))); return lv.flowers.filter(f => s.has(f)) }
export function simulate(lv, placed) {
  const towers = [...lv.stones, ...placed], days = [], heat = lv.embers.map(e => e.heat), wilted = new Set(), out = lv.embers.map(() => null), arrived = lv.embers.map(() => null)
  for (let t = 0; t < STEPS; t++) {
    const dark = new Set(towers.flatMap(p => shadow(p.cell, p.h, t)))
    const hit = lv.embers.map((e, i) => {
      if (!heat[i]) return false
      const c = where(e, t); if (c === -2) { arrived[i] ??= t; return false }
      if (c >= 0 && dark.has(c)) { if (!--heat[i]) out[i] = t; return true }
      return false
    })
    flowersHit(lv, towers, t).forEach(f => wilted.add(f))
    days.push({ heat: [...heat], hit, wilted: [...wilted], dark })
  }
  return { days, out, arrived, wilted: [...wilted], won: heat.every(h => !h) && !wilted.size }
}
export function blocked(lv) { return new Set([...lv.embers.flatMap(e => e.path), ...lv.flowers, ...lv.stones.map(s => s.cell)]) }
const pop = n => { let c = 0; while (n) { n &= n - 1; c++ } return c }
function tables(lv) {
  const no = blocked(lv), fl = new Set(lv.flowers), mask = (cell, h) => {
    let m = 0
    for (let t = 0; t < STEPS; t++) { const s = shadow(cell, h, t); if (s.some(c => fl.has(c))) return -1; lv.embers.forEach((e, i) => { const w = where(e, t); if (w >= 0 && s.includes(w)) m |= 1 << (i * 10 + t) }) }
    return m
  }
  const opts = {}
  for (const h of new Set(lv.pieces)) { opts[h] = []; for (let c = 0; c < N * N; c++) if (!no.has(c)) { const m = mask(c, h); if (m >= 0) opts[h].push([c, m]) } }
  return { opts, base: lv.stones.reduce((a, s) => a | mask(s.cell, s.h), 0) }
}
// Every full placement that wins. `space` counts all legal placements, `near` those one heat short.
export function solve(lv, limit = 1e9) {
  const { opts, base } = tables(lv), P = [...lv.pieces].sort((a, b) => b - a), sols = [], pick = []; let space = 0, near = 0
  const short = m => { let s = 0; lv.embers.forEach((e, i) => { s += Math.max(0, e.heat - pop(m >> (i * 10) & 1023)) }); return s }
  const go = (k, m, from) => {
    if (k === P.length) { space++; const s = short(m); if (!s) sols.push(pick.map((c, i) => ({ cell: c, h: P[i] }))); else if (s === 1) near++; return sols.length < limit }
    const o = opts[P[k]]
    for (let i = P[k] === P[k - 1] ? from : 0; i < o.length; i++) { if (pick.includes(o[i][0])) continue; pick[k] = o[i][0]; const ok = go(k + 1, m | o[i][1], i + 1); pick.length = k; if (!ok) return false }
    return true
  }
  go(0, base, 0); return { sols, space, near, options: Object.fromEntries(Object.entries(opts).map(([h, o]) => [h, o.length])) }
}
