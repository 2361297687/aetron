import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { portal } from './portal.js'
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
  assert.equal(touchesGate(hillGate, 0.5, 15.25, 0.5, 15.25), false)
  assert.equal(touchesGate(villageGate, 0, 49, 0, 49), false)
})
test('the return ring sits on the upper-right plateau and fits within its edges', () => {
  const { x, z } = hillGate
  const u = (x - z) * Math.SQRT1_2,
    v = (x + z) * Math.SQRT1_2
  assert.ok(u > hillBounds.right * 0.68 && v < hillBounds.top * 0.8)
  const y = hillHeight(x, z)
  assert.ok(y > 6)
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    const px = x + gateRadius * Math.sin(a)
    const pz = z + gateRadius * Math.cos(a)
    assert.ok(hillBounds.contains(px, pz) && hillsideOpen(px, pz))
    assert.equal(hillHeight(px, pz), y)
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
  let last = { x: 0.5, z: 15.25 }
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

test('both portals have a pickable 3D volume and animated, untextured geometry', () => {
  for (const gate of [villageGate, hillGate]) {
    const parent = new T.Group()
    const effect = portal(parent, gate, 0)
    effect.update(0)
    parent.updateMatrixWorld(true)
    let diamonds
    parent.traverse((o) => {
      assert.ok(!o.isSprite)
      if (!o.isMesh) return
      assert.ok(!o.material.map)
      assert.ok(o.geometry.type !== 'PlaneGeometry')
      if (o.isInstancedMesh) diamonds = o
    })
    assert.ok(diamonds)
    const initial = diamonds.instanceMatrix.array.slice()
    effect.update(0.46)
    assert.notDeepEqual(diamonds.instanceMatrix.array, initial)
    for (const side of [1, -1]) {
      const ray = new T.Raycaster(
        new T.Vector3(gate.x + side * 5, 1, gate.z),
        new T.Vector3(-side, 0, 0),
      )
      assert.equal(effect.hit(ray), true)
      ray.ray.origin.z += 2
      assert.equal(effect.hit(ray), false)
    }
    const top = new T.Raycaster(new T.Vector3(gate.x, 6, gate.z), new T.Vector3(0, -1, 0))
    assert.equal(effect.hit(top), true)
  }
})
