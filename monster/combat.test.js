import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encounter, homes } from './combat.js'
import { navigation } from '../map/navigation.js'
import { hillBounds, hillsideOpen, hillHeight } from '../map/hill-layout.js'

function setup() {
  const hero = { x: 0, z: 0 }
  const route = navigation([], hillBounds, () => true)
  const area = { route, height: () => 0, spawn: [0, 9] }
  const fight = encounter(area, hero, [
    { x: 1.25, z: 0 },
    { x: 0, z: 1 },
  ])
  const [m, other] = fight.monsters
  let walking = false
  const player = {
    walk() {
      walking = true
    },
    face() {},
    stop() {
      walking = false
    },
  }
  function tick(n) {
    for (let i = 0; i < n; i++) fight.update(0.05, player)
    return walking
  }
  return { hero, m, other, fight, tick, route }
}
test('all monster homes lie on reachable hillside terrain', () => {
  const route = navigation([], hillBounds, hillsideOpen)
  for (const m of homes) {
    assert.deepEqual(route({ x: 0, z: 9 }, m.x, m.z).at(-1), m)
    assert.ok(Number.isFinite(hillHeight(m.x, m.z)))
  }
})
test('approach and wind-up do not provoke neutral monsters until a punch lands', () => {
  const { hero, m, other, fight, tick } = setup()
  tick(60)
  assert.equal(fight.hp, 100)
  hero.x = -4
  fight.select(m)
  assert.equal(tick(15), true)
  assert.equal(m.state, 'idle')
  hero.x = 0
  tick(2)
  fight.cancel()
  tick(30)
  assert.equal(m.hp, 100)
  fight.select(m)
  assert.equal(tick(6), false)
  assert.equal(m.hp, 75)
  assert.equal(m.state, 'aggro')
  assert.equal(other.state, 'idle')
  assert.equal(fight.hp, 100)
})
test('a provoked mushroom follows a retreating hero, hits only in range, and returns home after escape', () => {
  const { hero, m, fight, tick } = setup()
  fight.select(m)
  tick(6)
  fight.cancel()
  hero.x = -6
  tick(20)
  assert.ok(m.x < 0)
  assert.equal(fight.hp, 100)
  tick(38)
  assert.equal(fight.hp, 88)
  hero.x = 18
  tick(1)
  assert.equal(m.state, 'return')
  tick(50)
  assert.equal(m.state, 'idle')
  assert.equal(m.x, m.home.x)
  assert.equal(m.hp, 100)
})
test('neither side can hit through a blocked slope', () => {
  const { route, m, fight, tick } = setup()
  fight.select(m)
  route.clear = () => false
  tick(30)
  assert.equal(m.hp, 100)
  route.clear = () => true
  tick(6)
  fight.cancel()
  route.clear = () => false
  tick(23)
  assert.equal(fight.hp, 100)
})
test('continuous attack ends at defeat and the monster respawns neutral', () => {
  const { m, fight, tick } = setup()
  fight.select(m)
  tick(60)
  assert.equal(fight.target, null)
  assert.equal(m.state, 'dead')
  fight.select(m)
  assert.equal(fight.target, null)
  tick(210)
  assert.equal(m.state, 'idle')
  assert.equal(m.hp, 100)
})
test('player defeat returns to the hillside entrance and clears aggro', () => {
  const { m, hero, fight, tick } = setup()
  fight.select(m)
  tick(6)
  fight.cancel()
  tick(245)
  assert.equal(fight.hp, 0)
  tick(45)
  assert.deepEqual(hero, { x: 0, z: 9 })
  assert.equal(m.state, 'idle')
  assert.equal(fight.hp, 100)
})
