import { test } from 'node:test'
import assert from 'node:assert/strict'
import { edge, hillHeight, hillBounds, hillsideOpen, ridges, toWorld } from './hill-layout.js'
import { villageGate, gateRadius } from './gates.js'
import { contact } from '../monster/contact.js'
import { framing } from './extent.js'
import { navigation } from './navigation.js'
import { bounds, crossings, leftBank, rightBank, bridgeAt } from './layout.js'

const route = navigation([])
const origin = { x: 0, z: 0 }

test('each screen-aligned walking area is twice its previous size', () => {
  for (const [b, previous] of [
    [bounds, 72 * 52],
    [hillBounds, 40 * 30],
  ]) {
    assert.ok(Math.abs((b.right - b.left) * (b.bottom - b.top) - 2 * previous) < 1e-9)
  }
})

test('outside clicks stop at all four screen edges and corners without wrapping', () => {
  for (const b of [bounds, hillBounds]) {
    const walk = navigation([], b, () => true)
    for (const u of [b.left, 0, b.right]) {
      for (const v of [b.top, 0, b.bottom]) {
        if (!u && !v) continue
        const [x, z] = toWorld(u, v).map((n) => Math.round(n * 4) / 4)
        const path = walk(origin, x * 3, z * 3)
        assert.deepEqual(path.at(-1), { x, z })
        assert.deepEqual(walk(path.at(-1), x * 3, z * 3), [])
        assert.ok(!walk.clear(path.at(-1), { x: x * 1.02, z: z * 1.02 }))
        for (const point of path) assert.ok(b.contains(point.x, point.z))
      }
    }
  }
})

test('camera holds at the screen edges on level and elevated terrain', () => {
  for (const area of [
    { bounds, height: () => 0 },
    { bounds: hillBounds, height: hillHeight },
  ]) {
    const b = area.bounds
    for (const width of [4.2, 15.1, 23]) {
      const cameraAt = (u, v) => {
        const [x, z] = toWorld(u, v)
        return framing(area, { x, z, y: area.height(x, z) }, width, 8.5)
      }
      const centered = cameraAt(0, 0)
      assert.equal(centered.offsetX, 0)
      assert.equal(centered.offsetY, 0)
      for (const u of [b.left, b.right]) {
        for (const v of [b.top, b.bottom]) {
          const edge = cameraAt(u, v)
          const inside = cameraAt(u - Math.sign(u), v - Math.sign(v))
          assert.ok(Math.abs(edge.x - inside.x) < 1e-8)
          assert.ok(Math.abs(edge.y - cameraAt(u, v - Math.sign(v)).y) < 1e-8)
          assert.ok(edge.offsetX * Math.sign(u) > width - 1 && Math.abs(edge.offsetX) < width)
          assert.ok(edge.offsetY * Math.sign(v) > 7.2 && Math.abs(edge.offsetY) < 8.5)
        }
      }
    }
  }
})

test('crossings line up with the bridge decks', () => {
  for (const z of crossings) {
    const start = { x: leftBank - 2, z }
    const goal = { x: 16, z }
    assert.deepEqual(route(start, goal.x, goal.z), [goal])
    assert.ok(bridgeAt((leftBank + rightBank) / 2, z))
  }
  let previous = { x: 5, z: 11 }
  for (const next of route(previous, 18, 11)) {
    for (let i = 1; i <= 100; i++) {
      const x = previous.x + ((next.x - previous.x) * i) / 100
      const z = previous.z + ((next.z - previous.z) * i) / 100
      if (x > leftBank && x < rightBank) assert.ok(bridgeAt(x, z))
    }
    previous = next
  }
  assert.deepEqual(previous, { x: 18, z: 11 })
})

test('all five pass shoulders can be crossed while rock faces block passage', () => {
  const hills = navigation([], hillBounds, hillsideOpen)
  for (const ridge of ridges) {
    for (const pass of ridge.passes) {
      const u = pass - 3.8
      const v = edge(u, ridge)
      const [x, z] = toWorld(u, v - 0.7)
      const [tx, tz] = toWorld(u, v + 0.7)
      assert.ok(hills.clear({ x, z }, { x: tx, z: tz }))
      const [wx, wz] = toWorld(pass - 6, edge(pass - 6, ridge))
      assert.equal(hills.clear({ x: wx, z: wz }, { x: wx, z: wz }), false)
    }
  }
  // The old blocked corner at the foot of the incline is now accessible.
  assert.ok(hills.clear({ x: -6.25, z: 1 }, { x: -8.75, z: 3.75 }))
})

test('a diagonal cannot skim the blocked corner on the hillside', () => {
  const hills = navigation([], hillBounds, hillsideOpen)
  const a = { x: -4.75, z: -8.75 }
  const b = { x: -2.25, z: -6 }
  assert.equal(hills.clear(a, b), false)
  assert.equal(hills.clear(b, a), false)
  const path = hills(a, b.x, b.z)
  assert.deepEqual(path.at(-1), b)
  let p = a
  for (const q of path) {
    assert.ok(hills.clear(p, q))
    for (let i = 0; i <= 500; i++) {
      const here = { x: p.x + ((q.x - p.x) * i) / 500, z: p.z + ((q.z - p.z) * i) / 500 }
      assert.ok(hills.clear(here, here))
    }
    p = q
  }
})

test('replanning from a blocked edge lets the player out without opening the terrain', () => {
  const hills = navigation([], hillBounds, hillsideOpen)
  const stuck = { x: -4.635, z: -8.6235 }
  assert.equal(hills.clear(stuck, stuck), false)
  const obstacles = [{ x: 0.75, z: 6.5 }]
  for (const [x, z] of [
    [0, 9],
    [4, 3],
    [-10, 0],
    [5, 12],
  ]) {
    assert.ok(hills(stuck, x, z, obstacles, contact).length > 0)
  }
  assert.equal(hills.clear(stuck, stuck), false)
})

test('overlapping a moving body allows retreat but never a shortcut through it', () => {
  const monster = { x: contact - 0.01, z: 0 }
  const back = route(origin, -4, 0, [monster], contact)
  assert.deepEqual(back, [{ x: -4, z: 0 }])
  const forward = route(origin, 4, 0, [monster], contact)
  assert.deepEqual(forward.at(-1), { x: 4, z: 0 })
  assert.ok(forward[0].x <= 0)
})

test('reset selects the nearest different open cell, outside portals and living bodies', () => {
  const safe = route.nearestSafe(origin)
  assert.equal(Math.hypot(safe.x, safe.z), 0.25)
  const hazards = [
    { ...villageGate, rad: gateRadius + 0.02 },
    { x: 0, z: 23, rad: contact + 0.02 },
  ]
  for (const point of [
    villageGate,
    hazards[1],
    { x: 11, z: 7 },
    { x: bounds.east, z: bounds.east - 64 },
  ]) {
    const landing = route.nearestSafe(point, hazards)
    assert.ok(Math.hypot(landing.x - point.x, landing.z - point.z) < 4)
    for (const dx of [-0.25, 0, 0.25])
      for (const dz of [-0.25, 0, 0.25]) {
        const q = { x: landing.x + dx, z: landing.z + dz }
        assert.ok(route.clear(landing, q))
        for (const hazard of hazards)
          assert.ok(Math.hypot(q.x - hazard.x, q.z - hazard.z) >= hazard.rad)
      }
  }
  assert.ok(route.clear(villageGate, villageGate))
})

test('reset escapes a sealed pocket rather than choosing another cell in it', () => {
  const open = (x, z) => Math.max(Math.abs(x), Math.abs(z)) !== 1
  const map = navigation([], { west: -4, east: 4, north: -4, south: 4 }, open)
  const free = map.nearestSafe(origin)
  assert.equal(Math.hypot(free.x, free.z), 1.5)
  assert.deepEqual(map(free, 3, 3).at(-1), { x: 3, z: 3 })
})
