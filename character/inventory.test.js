import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inventory, items } from './inventory.js'

test('only a shirt, shorts and knife are in the starting bag', () => {
  const state = inventory()
  assert.deepEqual(state.equipped, { top: null, bottom: null, weapon: null })
  assert.deepEqual(state.bag.filter(Boolean).map((item) => item.id), ['tunic', 'shorts', 'knife'])
})

test('each item belongs to either the bag or the matching slot for every outfit', () => {
  for (let mask = 0; mask < 8; mask++) {
    const state = inventory()
    const original = state.bag
    const worn = items.filter((_, i) => mask & (1 << i))
    worn.forEach(state.toggle)
    for (const item of items) {
      assert.equal(state.equipped[item.slot], worn.includes(item) ? item.id : null)
      assert.equal(state.bag.includes(item), !worn.includes(item))
    }
    const restored = inventory(JSON.parse(JSON.stringify(state.equipped)))
    assert.deepEqual(restored.equipped, state.equipped)
    assert.deepEqual(restored.bag, state.bag)
    worn.reverse().forEach(restored.toggle)
    assert.deepEqual(restored.bag, original)
  }
})

test('invalid saved gear cannot remove starter items or put a knife in a clothing slot', () => {
  const state = inventory({ top: 'knife', bottom: 'shorts', weapon: 'unknown' })
  assert.deepEqual(state.equipped, { top: null, bottom: 'shorts', weapon: null })
  assert.deepEqual(state.bag.filter(Boolean).map((item) => item.id), ['tunic', 'knife'])
})
