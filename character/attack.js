import { weapons } from './weapons.js'

// A click stores a direction, never a target to follow. Resolve contact at
// impact because both the player and the monster may move during wind-up.
export function attacks(hit = () => {}) {
  const queued = []
  let remaining = 0
  const state = {
    weapon: 'fist',
    hand: 1,
    hit: 0,
    aim: null,
    windup: 0,
    cooldown: 0,
    lastWeapon: null,
    get combat() {
      return remaining > 0 || state.aim !== null
    },
    attack(yaw) {
      remaining = 5
      if (state.aim !== null || state.cooldown > 0) queued.push(yaw)
      else begin(yaw)
    },
    equip(key) {
      if (key === state.weapon) return
      queued.length = 0
      state.weapon = key
      state.windup = 0
      state.aim = state.lastWeapon = null
    },
    cancel() {
      queued.length = 0
      remaining = state.windup = state.cooldown = state.hit = 0
      state.aim = state.lastWeapon = null
    },
    update(dt) {
      remaining = Math.max(0, remaining - dt)
      if (remaining < 1e-9) remaining = 0
      state.hit = Math.max(0, state.hit - dt)
      if (state.windup > 0) {
        state.windup -= dt
        if (state.windup > 1e-9) return
        dt = Math.max(0, -state.windup)
        state.windup = 0
        const spec = weapons[state.weapon]
        state.cooldown = spec.recovery
        hit(state.aim, spec)
      }
      state.cooldown = Math.max(0, state.cooldown - dt)
      if (state.cooldown < 1e-9) {
        state.cooldown = 0
        state.aim = null
        if (queued.length) begin(queued.shift())
      }
    },
  }
  function begin(yaw) {
    state.aim = yaw
    state.windup = weapons[state.weapon].windup
    state.lastWeapon = state.weapon
    if (state.weapon === 'fist') state.hand *= -1
  }
  return state
}
