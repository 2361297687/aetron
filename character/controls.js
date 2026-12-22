import { toWorld } from '../map/extent.js'

// Camera-relative directions. Normalize diagonals before applying the speed.
export function direction(right, down) {
  const length = Math.hypot(right, down)
  if (!length) return null
  const [x, z] = toWorld(right / length, down / length)
  return { x, z, yaw: Math.atan2(x, z) }
}

// Sweep short segments through the same grid as monsters. Try a tangent
// along the wall when a diagonal is blocked, without planning a detour.
export function movePlayer(pos, dir, distance, area) {
  const startX = pos.x,
    startZ = pos.z
  const steps = Math.ceil(distance / 0.1)
  function advance(dx, dz) {
    const [x, z] = area.bounds.constrain(pos.x + dx, pos.z + dz)
    const to = { x, z }
    const d = Math.hypot(x - pos.x, z - pos.z)
    // Pushing straight out of the map has no tangent to slide along.
    if (d < 1e-8) return true
    if (!area.route.clear(pos, to)) return false
    const allowed = area.battle.playerStep?.(to, d) ?? d
    if (allowed < 1e-8) return false
    pos.x += ((x - pos.x) * allowed) / d
    pos.z += ((z - pos.z) * allowed) / d
    return true
  }
  for (let i = 0; i < steps; i++) {
    const dx = (dir.x * distance) / steps,
      dz = (dir.z * distance) / steps
    if (advance(dx, dz)) continue
    const slide =
      Math.abs(dx) > Math.abs(dz)
        ? advance(dx, 0) || advance(0, dz)
        : advance(0, dz) || advance(dx, 0)
    if (!slide) break
  }
  pos.y = area.height(pos.x, pos.z)
  return Math.hypot(pos.x - startX, pos.z - startZ)
}

export function bindInput(attack) {
  const stick = document.querySelector('#stick')
  const strike = document.querySelector('#attack')
  const keys = new Set()
  const blocked = () =>
    document.getElementById('game').inert || document.querySelector('dialog[open]')
  let movement = null,
    aim = null
  window.addEventListener('keydown', (e) => {
    if (blocked() || e.altKey || e.ctrlKey || e.metaKey || !/^Key[WASD]$/.test(e.code)) return
    e.preventDefault()
    if (!e.repeat) keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  function pad(node, radius, change, end) {
    let id = null,
      x,
      y
    function update(e) {
      if (e.pointerId !== id) return
      const dx = e.clientX - x,
        dy = e.clientY - y,
        d = Math.hypot(dx, dy)
      const r = node.clientWidth * radius
      const factor = Math.min(1, r / (d || 1))
      node.style.setProperty('--dx', dx * factor + 'px')
      node.style.setProperty('--dy', dy * factor + 'px')
      change(d > r * 0.28 ? direction(dx, dy) : null)
    }
    function release() {
      id = null
      node.style.removeProperty('--dx')
      node.style.removeProperty('--dy')
      change(null)
    }
    node.onpointerdown = (e) => {
      if (id !== null || blocked() || e.button !== 0) return
      e.preventDefault()
      id = e.pointerId
      node.setPointerCapture(id)
      const box = node.getBoundingClientRect()
      x = end ? e.clientX : box.left + box.width / 2
      y = end ? e.clientY : box.top + box.height / 2
      update(e)
    }
    node.onpointermove = update
    node.onpointerup = (e) => {
      if (id !== e.pointerId) return
      update(e)
      if (!blocked()) end?.()
      release()
    }
    node.onlostpointercapture = node.onpointercancel = (e) => {
      if (e.pointerId === id) release()
    }
    return release
  }
  const lift = pad(stick, 0.33, (value) => (movement = value))
  const cancel = pad(
    strike,
    0.36,
    (value) => (aim = value),
    () => attack(aim),
  )
  function clear() {
    keys.clear()
    lift()
    cancel()
  }
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', clear)
  document.addEventListener('focusin', (e) => {
    if (e.target.closest('dialog')) clear()
  })
  return {
    clear,
    read: () =>
      movement ??
      direction(
        Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
        Number(keys.has('KeyS')) - Number(keys.has('KeyW')),
      ),
  }
}
