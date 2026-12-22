import { test } from 'node:test'
import assert from 'node:assert/strict'
import { direction, movePlayer } from './controls.js'
import { extent } from '../map/extent.js'
import { navigation } from '../map/navigation.js'

function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)
}

test('keyboard and stick use screen axes with no diagonal speed bonus', () => {
  assert.equal(direction(0, 0), null)
  const k = Math.SQRT1_2
  for (const [right, down, x, z] of [
    [0, -1, -k, -k],
    [1, 0, k, -k],
    [0, 1, k, k],
    [-1, 0, -k, k],
    [1, -1, 0, -1],
    [-48, -48, -1, 0],
  ]) {
    const d = direction(right, down)
    close(d.x, x)
    close(d.z, z)
    close(Math.sin(d.yaw), x)
    close(Math.cos(d.yaw), z)
  }
})
function flat(walkable = () => true) {
  const bounds = extent(10, -10, 10)
  return { bounds, route: navigation([], bounds, walkable), battle: {}, height: () => 0 }
}
test('long moves cannot cross walls, diagonal input can slide along them', () => {
  const area = flat((x) => x !== 1)
  const pos = { x: 0, z: 0 }
  movePlayer(pos, direction(1, 1), 3, area)
  assert.ok(pos.x < 1)
  movePlayer(pos, direction(0, 1), 2, area)
  assert.ok(pos.x < 1 && pos.z > 1)
})
test('the boundary stops outward input and permits returning in the opposite direction', () => {
  const area = flat()
  const pos = { x: 0, z: 0 }
  movePlayer(pos, direction(0, -1), 9, area)
  close(pos.x, -5)
  close(pos.z, -5)
  close(movePlayer(pos, direction(0, -1), 1, area), 0)
  close(movePlayer(pos, direction(0, 1), 1, area), 1)
})
test('the same travel distance applies on flat ground and slopes', () => {
  const area = flat()
  const pos = { x: 0, z: 0 }
  area.height = (x, z) => 0.5 * (x + z)
  for (const d of [1, -1, 1, -1]) {
    close(movePlayer(pos, direction(0, d), 2, area), 2)
    close(pos.y, area.height(pos.x, pos.z))
  }
})
