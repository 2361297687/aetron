import { weapons } from '../character/weapons.js'
import { roam } from './roam.js'
import { availableStep, contact } from './contact.js'
import { toWorld } from '../map/hill-layout.js'

export const maxHealth = 100
const bite = 1.45
const corpseLifetime = 5
const respawnDelay = 10
export const hasCorpse = (m) => m.state === 'dead' && m.deadAge < corpseLifetime - 1e-9
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)

// The first pair flank the entry path. Other groups live on higher terraces.
export const homes = [
  [-3.95, 5.1],
  [-11.58, 5.55],
  [4.48, 6.1],
  [-2.5, -4.9],
  [-10.2, -5.8],
  [8, -4.6],
  [-8, -14.3],
  [0.3, -14.6],
  [13.4, 6],
  [9.6, 12.2],
].map(([u, v]) => {
  const [x, z] = toWorld(u, v).map((n) => Math.round(n * 4) / 4)
  return { x, z }
})

function restore(m) {
  Object.assign(m, m.home, {
    hp: maxHealth,
    state: 'idle',
    path: [],
    yaw: Math.PI / 4,
    hit: 0,
    cooldown: 0,
    repath: 0,
    deadAge: 0,
    wait: 0.65 + ((m.index * 1.37 + 0.92) % 2.5),
    waypoint: null,
    speed: 0.72 + 0.085 * (m.index % 5),
    stride: 0,
    stun: 0,
    lastDamage: 0,
  })
}

function move(m, d, hero, height) {
  while (m.path.length && d > 0) {
    const next = m.path[0],
      gap = distance(m, next)
    if (gap > 0) m.yaw = facing(m, next)
    const allowed = availableStep(m, next, d, [hero], height)
    if (gap <= allowed) {
      m.x = next.x
      m.z = next.z
      m.path.shift()
    } else {
      m.x += ((next.x - m.x) * allowed) / gap
      m.z += ((next.z - m.z) * allowed) / gap
    }
    if (allowed < Math.min(gap, d)) return
    d -= gap
  }
}

// Simulation is independent of rendering. The hero's position and route are
// shared with ordinary click movement so that portals keep working in combat.
export function encounter(area, hero, spawns = homes, random = Math.random) {
  const monsters = spawns.map((home, index) => ({ home, index }))
  const state = {
    monsters,
    hero,
    target: null,
    hit: 0,
    cooldown: 0,
    windup: 0,
    hand: 1,
    weapon: 'fist',
    lastWeapon: null,
  }
  const { route, height } = area
  const close = (a, b, r) =>
    distance(a, b) <= r && Math.abs(height(a.x, a.z) - height(b.x, b.z)) < 1 && route.clear(a, b)
  let destination,
    guardRemaining = 0
  function cancel() {
    state.windup = 0
    state.target = null
  }
  function reset() {
    cancel()
    Object.assign(state, { hit: 0, cooldown: 0, lastWeapon: null })
    state.combat = false
    guardRemaining = 0
    monsters.forEach(restore)
  }
  reset()
  function equip(key) {
    if (state.weapon === key) return
    state.weapon = key
    state.combat = false
    guardRemaining = 0
    // Cancel an unfinished swing, but never bypass recovery with a swap.
    state.windup = 0
    state.lastWeapon = null
    destination = null
  }
  function select(m) {
    if (!m.hp || state.target === m) return
    cancel()
    state.target = m
    destination = null
  }
  function pursue(m, dt) {
    if (
      (distance(m, m.home) > 12 || distance(m, hero) > 14) &&
      !close(m, hero, weapons[state.weapon].reach)
    ) {
      m.state = 'return'
      m.repath = 0
      return
    }
    if (close(m, hero, bite)) {
      m.yaw = facing(m, hero)
      m.repath = 0
      if (m.cooldown <= 0) {
        m.cooldown = 1.38
        state.hit = 0.35
      }
      return
    }
    m.repath -= dt
    if (m.repath <= 0) {
      m.path = route.clear(m, hero) ? [{ x: hero.x, z: hero.z }] : route(m, hero.x, hero.z)
      m.repath = 0.28
    }
    move(m, 2.58 * dt, hero, height)
  }

  function pathTo(x, z) {
    const obstacles = monsters.filter((m) => m.hp && m !== state.target)
    return route(hero, x, z, obstacles, contact)
  }
  function playerStep(to, d) {
    return availableStep(
      hero,
      to,
      d,
      monsters.filter((m) => m.hp),
      height,
    )
  }
  function simulate(dt, player) {
    state.hit = Math.max(0, state.hit - dt)
    state.cooldown = Math.max(0, state.cooldown - dt)
    for (const m of monsters) {
      m.hit = Math.max(0, m.hit - dt)
      m.cooldown = Math.max(0, m.cooldown - dt)
      if (m.state === 'dead') {
        m.deadAge += dt
        if (m.deadAge >= respawnDelay - 1e-9 && distance(hero, m.home) >= contact) restore(m)
      } else if (m.stun > 0) {
        m.stun = Math.max(0, m.stun - dt)
      } else if (m.state === 'idle') {
        if (state.target !== m || distance(m, hero) > 2.1) roam(m, dt, area, hero, monsters, random)
        else m.waypoint = null
      } else if (m.state === 'return') {
        if (m.repath <= 0) {
          m.path = route(m, m.home.x, m.home.z, [hero], contact)
          m.repath = 0.5
        }
        m.repath -= dt
        move(m, dt * 3.1, hero, height)
        if (close(m, m.home, 0.18) && distance(hero, m.home) >= contact) restore(m)
      } else if (m.state === 'aggro') {
        pursue(m, dt)
      }
    }
    const target = state.target
    if (!target) return
    const spec = weapons[state.weapon]
    if (!close(hero, target, spec.reach)) {
      state.windup = 0
      if (!destination || distance(destination, target) > 0.25) {
        player.walk(target.x, target.z)
        destination = { x: target.x, z: target.z }
      }
      return
    }
    player.stop()
    player.face(facing(hero, target))
    destination = null
    if (state.cooldown > 0) return
    if (!state.windup) {
      state.windup = spec.windup
      state.lastWeapon = state.weapon
      if (state.weapon === 'fist') state.hand *= -1
    }
    state.windup = Math.max(0, state.windup - dt)
    if (state.windup > 0) return
    state.cooldown = spec.recovery
    if (target.state !== 'aggro') {
      target.state = 'aggro'
      target.cooldown = 0.56
      target.repath = 0
    }
    target.yaw = facing(target, hero)
    target.waypoint = null
    target.path = []
    target.repath = 0
    target.lastDamage = Math.min(target.hp, spec.damage)
    target.hp -= target.lastDamage
    target.stun = target.hp ? spec.stun : 0
    target.hit = 0.36
    if (!target.hp) {
      target.state = 'dead'
      cancel()
    }
  }
  function update(dt, player) {
    simulate(dt, player)
    // Stay ready between strikes and briefly after the last hit. Selecting a
    // distant target raises the guard without provoking a neutral mushroom.
    if (state.weapon !== 'fist') return
    const contactNow = state.hit > 0 || (state.lastWeapon === 'fist' && state.cooldown > 0)
    guardRemaining = contactNow ? 2 : Math.max(0, guardRemaining - dt)
    state.combat = !!state.target || guardRemaining > 0
  }
  return Object.assign(state, { update, select, reset, cancel, equip, pathTo, playerStep })
}
