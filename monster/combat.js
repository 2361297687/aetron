import { windupTime, recoveryTime } from '../character/punch.js'
import { availableStep, contact } from './contact.js'
import { toWorld } from '../map/hill-layout.js'

export const maxHealth = 100,
  punchDamage = 25
const reach = 1.48,
  bite = 1.45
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
    respawn: 0,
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
export function encounter(area, hero, spawns = homes) {
  const monsters = spawns.map((home) => ({ home }))
  const state = {
    monsters,
    hero,
    target: null,
    hit: 0,
    cooldown: 0,
    windup: 0,
    hand: 1,
  }
  const { route, height } = area
  const close = (a, b, r) =>
    distance(a, b) <= r && Math.abs(height(a.x, a.z) - height(b.x, b.z)) < 1 && route.clear(a, b)
  let destination
  function cancel() {
    state.windup = 0
    state.target = null
  }
  function reset() {
    cancel()
    Object.assign(state, { hit: 0, cooldown: 0 })
    monsters.forEach(restore)
  }
  reset()
  function select(m) {
    if (!m.hp || state.target === m) return
    cancel()
    state.target = m
    destination = null
  }
  function pursue(m, dt) {
    if ((distance(m, m.home) > 12 || distance(m, hero) > 14) && !close(m, hero, reach)) {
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
  function update(dt, player) {
    state.hit = Math.max(0, state.hit - dt)
    state.cooldown = Math.max(0, state.cooldown - dt)
    for (const m of monsters) {
      m.hit = Math.max(0, m.hit - dt)
      m.cooldown = Math.max(0, m.cooldown - dt)
      if (m.state === 'dead') {
        m.respawn -= dt
        if (m.respawn <= 0 && distance(hero, m.home) >= contact) restore(m)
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
    if (!close(hero, target, reach)) {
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
      state.windup = windupTime
      state.hand *= -1
    }
    state.windup = Math.max(0, state.windup - dt)
    if (state.windup > 0) return
    state.cooldown = recoveryTime
    if (target.state !== 'aggro') {
      target.state = 'aggro'
      target.cooldown = 0.56
      target.repath = 0
    }
    target.hp = Math.max(0, target.hp - punchDamage)
    target.hit = 0.36
    if (!target.hp) {
      target.state = 'dead'
      target.respawn = 10
      cancel()
    }
  }
  return Object.assign(state, { update, select, reset, cancel, pathTo, playerStep })
}
