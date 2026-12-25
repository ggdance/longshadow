import test from 'node:test'
import assert from 'node:assert/strict'
import { N, STEPS, SUN, id, shadow, simulate, solve, where, blocked } from '../src/core.js'
import { LEVELS } from '../src/levels.js'
test('shadow length and direction', () => {
  assert.deepEqual(shadow(id(1, 1), 2, 1), [id(2, 1), id(3, 1)]); assert.equal(shadow(id(1, 1), 2, 0).length, 4)
  assert.deepEqual(shadow(id(5, 5), 3, 2), [id(6, 6)]); assert.deepEqual(shadow(id(3, 3), 1, 9), [id(2, 3), id(1, 3)])
})
test('sparks move twice as fast and embers stop at the snow', () => {
  const path = [0, 1, 2, 3, 4]; assert.equal(where({ path, start: 1 }, 0), -1); assert.equal(where({ path, start: 1 }, 3), 2)
  assert.equal(where({ path, start: 1, fast: true }, 2), 2); assert.equal(where({ path, start: 1, fast: true }, 3), -2)
})
test('two shadows at once cool an ember only once', () => {
  const lv = { embers: [{ path: [id(3, 3), id(4, 3)], start: 2, heat: 2 }], flowers: [], stones: [], pieces: [] }
  assert.equal(simulate(lv, [{ cell: id(2, 2), h: 1 }, { cell: id(1, 1), h: 2 }]).days[2].heat[0], 1)
})
for (const [i, l] of LEVELS.entries()) test(`level ${i + 1} ${l.name}`, () => {
  const r = solve(l), no = blocked(l); assert.ok(r.sols.length >= 1); if (i >= 4) assert.equal(r.sols.length, 1)
  for (const s of r.sols) { assert.ok(simulate(l, s).won); assert.ok(s.every(p => !no.has(p.cell))) }
  assert.ok(!simulate(l, []).won); assert.ok(l.pieces.length < 2 || !solve({ ...l, pieces: l.pieces.slice(1) }, 1).sols.length, 'every tower is needed')
  for (const e of l.embers) { assert.ok(e.path.every((c, k) => !k || Math.abs(c % N - e.path[k - 1] % N) + Math.abs(Math.floor(c / N) - Math.floor(e.path[k - 1] / N)) === 1)); assert.equal(where(e, STEPS - 1), -2, 'would reach the snow') }
})
