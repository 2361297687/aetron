import { toWorld } from '../map/hill-layout.js'

export const maxHealth = 100,
  punchDamage = 25,
  collisionDamage = 12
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

function move(m, d) {
  while (m.path.length && d > 0) {
    const next = m.path[0],
      gap = distance(m, next)
    if (gap > 0) m.yaw = facing(m, next)
    if (gap <= d) {
      m.x = next.x
      m.z = next.z
      m.path.shift()
    } else {
      m.x += ((next.x - m.x) * d) / gap
      m.z += ((next.z - m.z) * d) / gap
    }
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
    hp: maxHealth,
    hit: 0,
    cooldown: 0,
    respawn: 0,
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
    Object.assign(state, { hp: maxHealth, respawn: 0, hit: 0, cooldown: 0 })
    monsters.forEach(restore)
  }
  reset()
  function select(m) {
    if (!state.hp || !m.hp || state.target === m) return
    cancel()
    state.target = m
    destination = null
  }
  function pursue(m, dt) {
    if ((distance(m, m.home) > 12 || distance(m, hero) > 14) && !close(m, hero, reach)) {
      m.state = 'return'
      m.path = route(m, m.home.x, m.home.z)
      return
    }
    if (close(m, hero, bite)) {
      m.yaw = facing(m, hero)
      m.repath = 0
      if (m.cooldown <= 0) {
        m.cooldown = 1.38
        state.hp = Math.max(0, state.hp - collisionDamage)
        state.hit = 0.35
        if (!state.hp) {
          cancel()
          state.respawn = 2
        }
      }
      return
    }
    m.repath -= dt
    if (m.repath <= 0) {
      m.path = route.clear(m, hero) ? [{ x: hero.x, z: hero.z }] : route(m, hero.x, hero.z)
      m.repath = 0.28
    }
    move(m, 2.58 * dt)
  }

  function update(dt, player) {
    if (!state.hp) {
      state.respawn -= dt
      if (state.respawn <= 0) {
        reset()
        hero.x = area.spawn[0]
        hero.z = area.spawn[1]
      }
      return
    }
    state.hit = Math.max(0, state.hit - dt)
    state.cooldown = Math.max(0, state.cooldown - dt)
    for (const m of monsters) {
      m.hit = Math.max(0, m.hit - dt)
      m.cooldown = Math.max(0, m.cooldown - dt)
      if (m.state === 'dead') {
        m.respawn -= dt
        if (m.respawn <= 0) restore(m)
      } else if (m.state === 'return') {
        move(m, dt * 3.1)
        if (!m.path.length) restore(m)
      } else if (m.state === 'aggro') {
        pursue(m, dt)
        if (!state.hp) {
          player.stop()
          return
        }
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
      state.windup = 0.21
      state.hand *= -1
    }
    state.windup = Math.max(0, state.windup - dt)
    if (state.windup > 0) return
    state.cooldown = 0.58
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
  return Object.assign(state, { update, select, reset, cancel })
}
