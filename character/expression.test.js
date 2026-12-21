import { test } from 'node:test'
import assert from 'node:assert/strict'
import { expression, face } from './expression.js'

test('idle blinks have half-closed frames and glances do not override running', () => {
  const idle = (t) => expression(t, 0, 0, 0, 0, 0, 0)
  assert.deepEqual([0, 2.83, 2.9, 2.97, 3.2, 6.7, 11].map(idle), [
    face.calm,
    face.half,
    face.blink,
    face.half,
    face.left,
    face.smile,
    face.right,
  ])
  assert.equal(expression(3.2, 1, 1, 0, 0, 0, 0), face.run)
})

test('guard, wind-up and punch override blinks, with pain and recovery taking priority', () => {
  const action = (wind, punch, hit = 0) => expression(2.9, 0, 0, 1, wind, punch, hit)
  assert.equal(action(0, 0), face.guard)
  assert.equal(action(1, 0), face.brace)
  assert.equal(action(0, 1), face.effort)
  assert.equal(action(0, 1, 0.34), face.hurt)
  assert.equal(action(0, 1, 0.13), face.wince)
})
