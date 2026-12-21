import { test } from 'node:test'
import assert from 'node:assert/strict'
import { weapons, slashPose } from '../character/weapons.js'
import { roamRadius } from './roam.js'
import { hillGate, gateRadius } from '../map/gates.js'
import { encounter, hasCorpse, homes } from './combat.js'
import { contact, availableStep } from './contact.js'
import { punchPose, windupTime, recoveryTime } from '../character/punch.js'
import { navigation } from '../map/navigation.js'
import { hillBounds, hillsideOpen, hillHeight } from '../map/hill-layout.js'

function setup() {
  const hero = { x: 0, z: 0 }
  const route = navigation([], hillBounds, () => true)
  const area = { route, height: () => 0, spawn: [0, 9] }
  const fight = encounter(area, hero, [
    { x: 1.4, z: 0 },
    { x: 0, z: 4 },
  ])
  const [m, other] = fight.monsters
  // Keep the starting range fixed for the combat tests. Patrols run separately below.
  m.wait = other.wait = Infinity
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
  assert.equal(fight.hit, 0)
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
  assert.equal(fight.hit, 0)
})
test('a provoked mushroom follows a retreating hero, hits only in range, and returns home after escape', () => {
  const { hero, m, fight, tick } = setup()
  fight.select(m)
  tick(6)
  fight.cancel()
  hero.x = -6
  tick(20)
  assert.ok(m.x < 0)
  assert.equal(fight.hit, 0)
  for (let i = 0; i < 40 && fight.hit === 0; i++) {
    tick(1)
    assert.ok(Math.hypot(m.x - hero.x, m.z - hero.z) >= contact - 1e-8)
  }
  assert.ok(fight.hit > 0)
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
  assert.equal(fight.hit, 0)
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
test('repeated counterattacks animate but never interrupt play or send the hero home', () => {
  const { m, hero, fight, tick } = setup()
  fight.select(m)
  tick(5)
  fight.cancel()
  let hits = 0
  for (let i = 0; i < 640; i++) {
    const before = fight.hit
    tick(1)
    if (fight.hit > before) hits++
    assert.deepEqual(hero, { x: 0, z: 0 })
  }
  assert.ok(hits > 20)
  assert.equal(m.state, 'aggro')
  fight.select(m)
  tick(7)
  assert.equal(m.hp, 50)
})

test('both bodies stop at contact even during a long step and can separate or slide', () => {
  const a = { x: -4, z: 0 },
    b = { x: 0, z: 0 }
  const flat = () => 0
  for (const sign of [-1, 1]) {
    a.x = sign * 4
    const dest = { x: -a.x, z: 0 }
    assert.equal(availableStep(a, dest, 8, [b], flat), 4 - contact)
    a.x = sign * contact
    assert.equal(availableStep(a, b, 1, [b], flat), 0)
    assert.equal(availableStep(a, { x: a.x, z: 1 }, 1, [b], flat), 1)
    assert.equal(availableStep(a, { x: a.x * 2, z: 0 }, 1, [b], flat), 1)
  }
  assert.equal(
    availableStep(a, b, 1, [b], (x) => (x === 0 ? 2.5 : 0)),
    1,
  )
})

test('a click beyond a live monster routes around it, but attacking approaches contact', () => {
  const { hero, m, fight } = setup()
  hero.x = -3
  const path = fight.pathTo(5, 0)
  assert.ok(path.length > 1)
  assert.deepEqual(path.at(-1), { x: 5, z: 0 })
  for (const step of path) {
    const gap = Math.hypot(hero.x - step.x, hero.z - step.z)
    assert.equal(fight.playerStep(step, gap), gap)
    Object.assign(hero, step)
  }
  fight.select(m)
  assert.deepEqual(fight.pathTo(m.x, m.z), [{ x: 1.5, z: 0 }])
  assert.ok(Math.abs(fight.playerStep(m, 6) - (5 - m.x - contact)) < 1e-8)
})

test('a corpse is passable immediately, vanishes at five seconds and respawns at ten', () => {
  const { fight, m, tick } = setup()
  fight.select(m)
  for (let i = 0; i < 60 && m.hp; i++) tick(1)
  assert.equal(m.state, 'dead')
  assert.equal(m.deadAge, 0)
  assert.equal(hasCorpse(m), true)
  fight.select(m)
  assert.equal(fight.target, null)
  assert.deepEqual(fight.pathTo(4, 0), [{ x: 4, z: 0 }])
  assert.equal(fight.playerStep({ x: 4, z: 0 }, 4), 4)
  tick(99)
  assert.equal(hasCorpse(m), true)
  tick(1)
  assert.equal(hasCorpse(m), false)
  assert.equal(m.state, 'dead')
  tick(99)
  assert.equal(m.hp, 0)
  tick(1)
  assert.equal(m.state, 'idle')
  assert.equal(m.deadAge, 0)
  assert.equal(hasCorpse(m), false)
  assert.ok(fight.playerStep({ x: 4, z: 0 }, 4) < 4)
})

test('defeated monsters are passable and wait until their spawn point is unoccupied', () => {
  const { hero, m, fight, tick } = setup()
  fight.select(m)
  tick(50)
  assert.equal(m.hp, 0)
  assert.equal(fight.playerStep({ x: 4, z: 0 }, 4), 4)
  hero.x = m.x
  tick(220)
  assert.equal(m.hp, 0)
  hero.x = 0
  tick(1)
  assert.equal(m.hp, 100)
})

test('punch extends rapidly, holds at impact and retracts before the next strike', () => {
  const pose = (windup, cooldown = 0) => punchPose({ windup, cooldown })
  assert.equal(pose(windupTime).drive, 0)
  assert.ok(pose(0.06).load > 0.96)
  assert.ok(pose(0.005).drive > 0.96)
  assert.equal(pose(0, recoveryTime - 0.05).drive, 1)
  assert.equal(pose(0, recoveryTime - 0.23).drive, 0)
  assert.ok(windupTime + recoveryTime < 0.6)
})

test('the player can leave contact in any direction around a stationary or moving mushroom', () => {
  const route = navigation([], hillBounds, () => true)
  for (const home of [
    { x: 0, z: 0 },
    { x: 0.112, z: 0.081 },
  ]) {
    const hero = { x: 0, z: 0 }
    const fight = encounter({ route, height: () => 0 }, hero, [home])
    for (let i = 0; i < 144; i++) {
      const a = (i * Math.PI) / 72
      hero.x = home.x + contact * Math.sin(a)
      hero.z = home.z + contact * Math.cos(a)
      const path = fight.pathTo(-5 * Math.sin(a), -5 * Math.cos(a))
      assert.ok(path.length > 0)
      for (const step of path) {
        const gap = Math.hypot(step.x - hero.x, step.z - hero.z)
        assert.ok(fight.playerStep(step, gap) >= gap - 1e-8)
        Object.assign(hero, step)
      }
    }
  }
})

test('neutral mushrooms wander independently within their homes and avoid the hero and gate', () => {
  const hero = { x: 0, z: 9 }
  const route = navigation([], hillBounds, hillsideOpen)
  const area = { route, height: hillHeight, bounds: hillBounds, gate: hillGate }
  let seed = 42
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32
  const fight = encounter(area, hero, homes, random)
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const stopped = new Set()
  for (let i = 0; i < 1800; i++) {
    fight.update(0.05)
    for (const m of fight.monsters) {
      if (m.stride && !m.waypoint) stopped.add(m)
      assert.equal(m.state, 'idle')
      assert.ok(distance(m, m.home) <= roamRadius + 1e-8)
      assert.ok(distance(m, hero) >= contact - 1e-8)
      assert.ok(distance(m, hillGate) > gateRadius)
      assert.ok(route.clear(m, m))
    }
  }
  assert.equal(stopped.size, homes.length)
  for (const m of fight.monsters) assert.ok(m.stride > 5)
  assert.equal(fight.hit, 0)
})

test('hit stun blocks both a ready counterattack and pursuit, then releases the mushroom', () => {
  for (const retreat of [true, false]) {
    const { hero, m, fight, tick } = setup()
    fight.select(m)
    tick(3)
    assert.equal(m.stun, weapons.fist.stun)
    fight.cancel()
    m.cooldown = 0
    if (retreat) hero.x = -3
    tick(5)
    assert.equal(fight.hit, 0)
    assert.equal(m.x, m.home.x)
    tick(2)
    assert.equal(m.stun, 0)
    if (retreat) assert.ok(m.x < m.home.x)
    else assert.ok(fight.hit > 0)
  }
})

test('switching weapons cancels wind-up, preserves recovery and keeps the target', () => {
  const { m, fight, tick } = setup()
  fight.select(m)
  tick(2)
  fight.equip('knife')
  tick(3)
  assert.equal(m.hp, 100)
  tick(2)
  assert.equal(m.hp, 65)
  assert.ok(m.stun > 0)
  const cooldown = fight.cooldown
  fight.equip('fist')
  assert.equal(fight.cooldown, cooldown)
  assert.equal(fight.target, m)
  tick(8)
  assert.equal(m.hp, 65)
  tick(5)
  assert.equal(m.hp, 40)
  assert.equal(m.lastDamage, 25)
})

test('knife can reach farther, deals actual remaining health on defeat and stays equipped', () => {
  const { hero, m, fight, tick } = setup()
  hero.x = -0.3
  fight.select(m)
  assert.equal(tick(1), true)
  fight.equip('knife')
  assert.equal(tick(1), false)
  tick(35)
  assert.equal(m.hp, 0)
  assert.equal(m.lastDamage, 30)
  fight.reset()
  assert.equal(fight.weapon, 'knife')
  assert.equal(m.stun, 0)
})

test('knife winds up to one side, crosses at impact, and lowers to guard', () => {
  const { windup, recovery } = weapons.knife
  assert.equal(slashPose({ windup }).weight, 0)
  assert.equal(slashPose({ windup: 0.08 }).sweep, 0)
  const strike = slashPose({ cooldown: recovery })
  assert.equal(strike.weight, 1)
  assert.equal(strike.sweep, 0.5)
  assert.ok(strike.trail)
  assert.equal(slashPose({ cooldown: recovery - 0.1 }).sweep, 1)
  assert.equal(slashPose(null).weight, 0)
  assert.equal(slashPose(null).trail, false)
})

test('unarmed guard covers approach, alternating strikes and recovery before returning to idle', () => {
  const { fight, hero, m, tick } = setup()
  assert.equal(fight.combat, false)
  hero.x = -3
  fight.select(m)
  tick(4)
  assert.equal(fight.combat, true)
  assert.equal(m.hp, 100)
  hero.x = 0
  const hands = []
  for (let i = 0; i < 60 && m.hp; i++) {
    const hp = m.hp
    tick(1)
    if (hp !== m.hp) hands.push(fight.hand)
    assert.equal(fight.combat, true)
  }
  assert.deepEqual(hands, [-1, 1, -1, 1])
  tick(28)
  assert.equal(fight.combat, true)
  tick(25)
  assert.equal(fight.combat, false)
})

test('swapping to the knife or leaving the area drops guard, being hit unarmed raises it', () => {
  const { fight, m, tick } = setup()
  fight.select(m)
  tick(2)
  fight.equip('knife')
  tick(8)
  assert.equal(fight.combat, false)
  fight.cancel()
  fight.equip('fist')
  tick(1)
  assert.equal(fight.combat, false)
  tick(10)
  assert.ok(fight.hit > 0)
  assert.equal(fight.combat, true)
  fight.reset()
  assert.equal(fight.combat, false)
  tick(1)
  assert.equal(fight.combat, false)
})
