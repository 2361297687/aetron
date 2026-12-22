import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  footing,
  incline,
  strideProfile,
  strideHeight,
  maxHipHeight,
  legAngles,
  legSegment,
  walkStride,
  runStride,
  scale,
  step,
  turnToward,
} from './footing.js'
import { villageHeight, crossings, deckHeight } from '../map/layout.js'
import { hillHeight } from '../map/hill-layout.js'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

test('the supporting foot cancels forward travel at every walk/run blend', () => {
  for (const run of [0, 0.25, 0.5, 0.75, 1]) {
    const stride = walkStride + (runStride - walkStride) * run
    const initial = step(0, run)
    for (let frame = 0; frame < 100; frame++) {
      const phase = frame / 100
      const contact = step(phase, run)
      if (phase <= 0.25) near(contact.up, 0)
      if (contact.up === 0) near(contact.z + phase * stride, initial.z)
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

test('walk has overlapping contacts, run has flight and the ankle rolls around its support', () => {
  const pos = { x: 0, y: 0, z: 0 }
  for (const grade of [-0.52, -0.3, 0, 0.3, 0.52]) {
    const height = (x, z) => grade * z
    const slope = incline(0, pos, height)
    near(incline(Math.PI, pos, height), -slope)
    near(incline(Math.PI / 2, pos, height), 0)
    const walk = strideProfile(0, 0, pos, height)
    const sprint = strideProfile(1, 0, pos, height)
    near(step(0.5, 0, walk).up, 0)
    near(step(0, 0, walk).up, 0)
    assert.ok(step(0.42, 1, sprint).up > 0 && step(0.92, 1, sprint).up > 0)
    const angle = -Math.atan(grade)
    for (const run of [0, 0.5, 1]) {
      const profile = strideProfile(run, 0, pos, height)
      for (let i = 0; i < 100; i++) {
        const phase = i / 100
        if (step(phase, run, profile).up > 0) continue
        const f = footing(phase, run, 1, 1, 0, pos, height)
        const [z, y] = f.pitch < angle ? [-3, -3.8] : [10, -4]
        const contact = phase * profile.length + f.z + z * Math.cos(f.pitch) + y * Math.sin(f.pitch)
        near(contact, step(0, run, profile).z + z * Math.cos(angle) + y * Math.sin(angle))
      }
    }
  }
})

test('descending a ramp keeps knees flexed and prevents the rear foot folding against the shin', () => {
  const pos = { x: 0, y: 0, z: 0 }
  for (const grade of [-0.3, -0.45, -0.52]) {
    const height = (x, z) => grade * z
    const slope = incline(0, pos, height)
    for (const run of [0, 0.5, 1]) {
      for (let i = 0; i < 100; i++) {
        const phase = i / 100
        const w = 2 * Math.PI * phase
        const feet = [-1, 1].map((s) => {
          const u = (phase + (s > 0 ? 0.5 : 0)) % 1
          const f = footing(u, run, 1, s, 0, pos, height)
          f.x -= s * 5.3
          return f
        })
        const pelvis = Math.min(
          strideHeight(w, run, slope),
          ...feet.map((f) => maxHipHeight(f, f.x, f.z)),
        )
        assert.ok(pelvis > 25 && pelvis < 30)
        for (const f of feet) {
          const leg = legAngles(f.x, pelvis - f.y, f.z)
          assert.ok(Math.abs(f.pitch - leg.hip - leg.knee) < 0.85)
          if (!run) assert.ok(leg.knee > 0.2 && leg.knee < 2.15)
        }
      }
    }
  }
})

test('side slopes narrow the stance without raising step frequency in either direction', () => {
  const pos = { x: 0, y: 0, z: 0 }
  const height = (x, z) => 0.52 * x
  for (const run of [0, 1]) {
    const left = strideProfile(run, 0, pos, height)
    const right = strideProfile(run, Math.PI, pos, height)
    near(left.length, right.length)
    near(left.length, strideProfile(run, 0).length)
    const flat = footing(0, run, 1, 1, 0, pos, null)
    const tilted = footing(0, run, 1, 1, 0, pos, height)
    assert.ok(tilted.x < flat.x)
    near(step(0, run, left).z - step(0.2, run, left).z, 0.2 * left.length)
  }
})

test('turning takes the shortest arc across the angle seam', () => {
  const dt = 1 / 60
  near(turnToward(Math.PI - 0.03, 0.03 - Math.PI, dt), Math.PI + 0.03)
  let yaw = 0
  for (let i = 0; i < 12; i++) yaw = turnToward(yaw, Math.PI, dt)
  near(yaw, Math.PI)
})

test('running alternates contacts about nine frames apart at 30 fps with a flight phase', () => {
  const frames = (runStride * scale * 30) / (2 * 4.1496)
  assert.ok(Math.abs(frames - 9) < 0.25)
  const landing = step(0, 1)
  const push = step(0.25, 1)
  const flight = step(0.375, 1)
  assert.ok(landing.z > 0 && landing.pitch < 0)
  assert.ok(push.up === 0 && push.z < 0 && push.pitch > 0)
  assert.ok(flight.up > 0 && step(0.875, 1).up > 0)
  assert.ok(strideHeight(0.75 * Math.PI, 1, 0) > strideHeight(0.25 * Math.PI, 1, 0) + 4)
})

test('stride length stays the same on flat ground, climbs, descents and reversals', () => {
  for (const run of [0, 0.5, 1]) {
    const flat = strideProfile(run, 0).length
    for (const yaw of [0, Math.PI, 0, Math.PI / 4, Math.PI / 2]) {
      const profile = strideProfile(run, yaw, { x: 0, z: 0 }, (x, z) => z * 0.52)
      near(profile.length, flat)
    }
  }
})

test('backpedal and sidestep reverse the planted foot travel while facing the same target', () => {
  const pos = { x: 0, y: 0, z: 0 }
  for (const run of [0, 1]) {
    const profile = strideProfile(run, 0, pos)
    const foot = (phase, turn) => footing(phase, run, 1, 1, 0, pos, null, 1, { ...profile, turn })
    for (const turn of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
      const a = foot(0, turn)
      const b = foot(0.17, turn)
      assert.ok((b.z - a.z) * Math.cos(turn) + (b.x - a.x) * Math.sin(turn) < 0)
    }
  }
})
