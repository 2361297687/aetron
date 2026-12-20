import { test } from 'node:test'
import assert from 'node:assert/strict'
import { navigation } from './navigation.js'
import { bounds, crossings, leftBank, rightBank, bridgeAt } from './layout.js'

const route = navigation([])
const origin = { x: 0, z: 0 }

test('the walking rectangle has three times the original area', () => {
  assert.equal((bounds.east - bounds.west) * (bounds.south - bounds.north), 3 * 39 * 32)
})

test('outside clicks stop at all four edges and corners without wrapping', () => {
  const { west, east, north, south } = bounds
  for (const x of [west, 0, east]) {
    for (const z of [north, 0, south]) {
      if (!x && !z) continue
      const path = route(origin, x * 3, z * 3)
      assert.deepEqual(path.at(-1), { x, z })
      assert.deepEqual(route(path.at(-1), x * 3, z * 3), [])
      for (const point of path) {
        assert.ok(point.x >= west && point.x <= east && point.z >= north && point.z <= south)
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
