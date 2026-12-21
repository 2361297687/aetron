import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  footing,
  maxHipHeight,
  legAngles,
  legSegment,
  walkStride,
  runStride,
  step,
} from './footing.js'
import { villageHeight, crossings, deckHeight } from '../map/layout.js'
import { hillHeight } from '../map/hill-layout.js'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

test('the supporting foot cancels forward travel at every walk/run blend', () => {
  for (const run of [0, 0.25, 0.5, 0.75, 1]) {
    const stride = walkStride + (runStride - walkStride) * run
    const initial = step(0, run)
    for (let frame = 0; frame <= 30; frame++) {
      const phase = frame / 100
      const contact = step(phase, run)
      near(contact.z + phase * stride, initial.z)
      near(contact.up, 0)
    }
    near(step(1, run).z, initial.z)
    near(step(1, run).pitch, initial.pitch)
    assert.ok(step(0.72, run).up > 3)
  }
})

test('the same smooth deck profile supports all three crossings', () => {
  for (const z of crossings) {
    near(villageHeight(11.17, z), deckHeight(11.17))
    assert.ok(villageHeight(11.17, z) > villageHeight(9, z))
    assert.equal(villageHeight(8, z), 0)
    assert.equal(villageHeight(14.5, z), 0)
  }
})

test('hip and knee angles reconstruct each planted ankle on level ground, bridges and hills', () => {
  for (const [height, x, z] of [
    [villageHeight, 0, 0],
    [villageHeight, 9, 0],
    [hillHeight, -1.414, 1.414],
  ]) {
    for (const yaw of [0, 0.785, -1.57, 2.86]) {
      for (const run of [0, 0.5, 1])
        for (const amount of [0, 1]) {
          for (let i = 0; i < 32; i++) {
            const feet = [-1, 1].map((s) => {
              const foot = footing(
                (i / 32 + (s > 0 ? 0.5 : 0)) % 1,
                run,
                amount,
                s,
                yaw,
                { x, y: height(x, z), z },
                height,
              )
              foot.x -= s * 5.3
              return foot
            })
            const pelvis = Math.min(30.78, ...feet.map((f) => maxHipHeight(f, f.x, f.z)))
            for (const { x: dx, y, z: dz, roll, pitch } of feet) {
              assert.ok(Number.isFinite(roll + pitch))
              const leg = legAngles(dx, pelvis - y, dz)
              const span = legSegment * (Math.cos(leg.hip) + Math.cos(leg.hip + leg.knee))
              near(span * Math.sin(leg.roll), dx)
              near(span * Math.cos(leg.roll), pelvis - y)
              near(-legSegment * (Math.sin(leg.hip) + Math.sin(leg.hip + leg.knee)), dz)
            }
          }
        }
    }
  }
})
