import { test } from 'node:test'
import assert from 'node:assert/strict'
import { navigation } from './navigation.js'
import { hillBounds, hillsideOpen, hillHeight, edge, ridges, toWorld } from './hill-layout.js'
import { touchesGate, gateRadius, villageGate, hillGate } from './gates.js'

test('walking or running through the lower gate triggers on contact, including a grazing step', () => {
  const { x, z } = villageGate
  assert.equal(touchesGate(villageGate, x, z - 2, x, z - 1), true)
  assert.equal(
    touchesGate(villageGate, x - 0.2, z - gateRadius + 0.005, x + 0.2, z - gateRadius + 0.005),
    true,
  )
  assert.equal(
    touchesGate(villageGate, x - 0.2, z - gateRadius - 0.01, x + 0.2, z - gateRadius - 0.01),
    false,
  )
  assert.equal(touchesGate(villageGate, x, -24, x, -26), false)
  assert.equal(touchesGate(hillGate, 0, 9, 0, 9), false)
  assert.equal(touchesGate(villageGate, 0, 21, 0, 21), false)
})
test('the ground beneath the return ring is level', () => {
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    assert.equal(
      Math.abs(
        hillHeight(hillGate.x + gateRadius * Math.sin(a), hillGate.z + gateRadius * Math.cos(a)),
      ),
      0,
    )
  }
})
test('each rock face blocks movement and its slopes are open', () => {
  for (const ridge of ridges) {
    const u = ridge.passes[0]
    assert.ok(hillsideOpen(...toWorld(u, edge(u, ridge))))
    const side = u + 6
    assert.ok(!hillsideOpen(...toWorld(side, edge(side, ridge))))
  }
})
test('paths from the hillside entrance reach the summit and the return portal', () => {
  const route = navigation([], hillBounds, hillsideOpen)
  let last = { x: 0, z: 9 }
  for (const goal of [
    { x: -14, z: -14 },
    { x: hillGate.x, z: hillGate.z },
  ]) {
    for (const point of route(last, goal.x, goal.z)) {
      const steps = Math.ceil(Math.hypot(point.x - last.x, point.z - last.z) * 10)
      let y = hillHeight(last.x, last.z)
      for (let j = 1; j <= steps; j++) {
        const x = last.x + ((point.x - last.x) * j) / steps,
          z = last.z + ((point.z - last.z) * j) / steps
        const height = hillHeight(x, z)
        assert.ok(Math.abs(y - height) < 0.15)
        y = height
      }
      last = point
    }
    assert.deepEqual(last, goal)
  }
})
