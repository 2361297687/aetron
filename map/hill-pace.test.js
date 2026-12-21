import { test } from 'node:test'
import assert from 'node:assert/strict'
import { edge, hillGate, hillPace, ridges, toWorld } from './hill-layout.js'

test('level ground has no pace adjustment in any direction', () => {
  for (let i = 0; i < 8; i++) {
    const yaw = (Math.PI * i) / 4
    assert.equal(hillPace(hillGate.x, hillGate.z, Math.sin(yaw), Math.cos(yaw)), 1)
  }
})

// Traverse the same 6.5 horizontal map units in both directions. Count a
// fractional last frame to compare walking, running and different frame rates.
function crossingTime(u, center, sign, speed, fps) {
  const k = Math.SQRT1_2 * sign
  const budget = speed / fps
  let distance = 0,
    time = 0,
    previous
  while (distance < 6.5) {
    const remaining = 6.5 - distance
    const v = center + sign * (distance - 3.25 + Math.min(budget, remaining) / 2)
    const [x, z] = toWorld(u, v)
    const factor = hillPace(x, z, k, k)
    assert.ok(factor >= 0.88 && factor <= 1.08)
    if (Math.abs(v - center) < 1.4) assert.ok(sign < 0 ? factor < 1 : factor > 1)
    if (previous !== undefined) assert.ok(Math.abs(factor - previous) < 0.045)
    previous = factor
    const step = Math.min(remaining, budget * factor)
    distance += step
    time += step / (speed * factor)
  }
  return time
}

test('every pass takes longer uphill and less time downhill than the same distance on flat ground', () => {
  for (const ridge of ridges) {
    for (const u of ridge.passes) {
      const center = edge(u, ridge)
      for (const speed of [2.04516, 4.1496]) {
        const flat = 6.5 / speed
        for (const sign of [-1, 1]) {
          const times = [10, 30, 60].map((fps) => crossingTime(u, center, sign, speed, fps))
          for (const time of times) assert.ok(sign < 0 ? time > flat : time < flat)
          assert.ok(Math.max(...times) - Math.min(...times) < flat * 0.002)
        }
      }
    }
  }
})

test('reversing a diagonal climb changes the sign of the speed adjustment', () => {
  for (const ridge of ridges) {
    for (const u of ridge.passes) {
      const [x, z] = toWorld(u, edge(u, ridge))
      for (const [dx, dz] of [
        [-1, 0],
        [0, -1],
      ]) {
        const up = hillPace(x, z, dx, dz)
        const down = hillPace(x, z, -dx, -dz)
        assert.ok(up >= 0.88 && up < 1)
        assert.ok(down <= 1.08 && down > 1)
      }
    }
  }
})
