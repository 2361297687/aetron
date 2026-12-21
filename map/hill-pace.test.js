import { test } from 'node:test'
import assert from 'node:assert/strict'
import { edge, elevation, hillHeight, hillGate, hillPace, ridges, toWorld } from './hill-layout.js'
import { projectedDistance } from './extent.js'

test('level ground has no pace adjustment in any direction', () => {
  for (let i = 0; i < 8; i++) {
    const yaw = (Math.PI * i) / 4
    assert.equal(hillPace(hillGate.x, hillGate.z, Math.sin(yaw), Math.cos(yaw)), 1)
  }
})

test('both walking and running slow on the ascent and speed up on the descent of every pass', () => {
  for (const ridge of ridges) {
    for (const u of ridge.passes) {
      const center = edge(u, ridge)
      for (const sign of [-1, 1]) {
        const k = Math.SQRT1_2 * sign
        for (const budget of [2.04516 / 60, 4.1496 / 30, 4.1496 / 10]) {
          let v = center - sign * 3.25
          let previous,
            peak = 1
          while ((v - center) * sign < 3.25) {
            const [x, z] = toWorld(u, v + (sign * budget) / 2)
            const next = v + sign * budget * hillPace(x, z, k, k)
            const rise = elevation(u, next) - elevation(u, v)
            // At a 30° camera angle, measure the resulting displacement
            // against a flat step along this same line of sight.
            const ratio = (sign * (next - v - Math.sqrt(3) * rise)) / budget
            assert.ok(ratio > 0.85 && ratio < 1.12)
            if (previous !== undefined) assert.ok(Math.abs(ratio - previous) < 0.045)
            peak = sign < 0 ? Math.min(peak, ratio) : Math.max(peak, ratio)
            previous = ratio
            v = next
          }
          if (sign < 0) assert.ok(peak < 0.92)
          else assert.ok(peak > 1.05)
        }
      }
    }
  }
})

test('diagonal climbs use the grade of the route and are slower than the reverse trip', () => {
  for (const ridge of ridges) {
    for (const u of ridge.passes) {
      const v = edge(u, ridge)
      const [x, z] = toWorld(u, v)
      for (const [dx, dz] of [
        [-1, 0],
        [0, -1],
      ]) {
        const up = hillPace(x, z, dx, dz)
        const down = hillPace(x, z, -dx, -dz)
        assert.ok(0 < up && up < down)
        const forward = [x + dx * 0.01, z + dz * 0.01]
        const grade = (hillHeight(...forward) - hillHeight(x, z)) / 0.01
        const stretch = projectedDistance(dx, grade, dz) / projectedDistance(dx, 0, dz)
        assert.ok(up * stretch < 1 && down * stretch > 1)
      }
    }
  }
})
