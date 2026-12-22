import { framing, toWorld } from './map/extent.js'
import { controls, showArea } from './ui.js'
import * as T from 'three'
import { contact } from './monster/contact.js'
import { minimap } from './map/minimap.js'
import { portal } from './map/portal.js'
import { villageGate, gateRadius, touchesGate } from './map/gates.js'
import { trackShadow } from './character/shadow.js'
import { bounds, villageHeight } from './map/layout.js'
import { wardrobe } from './character/wardrobe.js'
import { attacks } from './character/attack.js'
import { bindInput, movePlayer } from './character/controls.js'
import { loadHero, moveSpeed } from './character/player.js'
import { navigation } from './map/navigation.js'
import { V, group, paint } from './art.js'
const canvas = document.querySelector('#world'),
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-10, 10, 8, -8, 0.1, 140)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
scene.background = new T.Color(0x86d9ff)
scene.add(new T.HemisphereLight(0xfff6ed, 0xffdbc4, 1.85))
const sun = new T.DirectionalLight(0xfff5e3, 2.21)
sun.position.set(-22, 68, 34)
scene.add(sun)
Object.assign(sun.shadow.camera, {
  left: -70,
  right: 70,
  top: 70,
  bottom: -70,
  near: 0.5,
  far: 156,
})
const shadowSize = Math.min(renderer.capabilities.maxTextureSize, innerWidth < 560 ? 2048 : 4096)
sun.shadow.mapSize.set(shadowSize, shadowSize)
sun.shadow.normalBias = 0.029
sun.shadow.bias = -0.00021
sun.castShadow = true
function prepare(data) {
  const { gate, height, root, blocks, bounds, walkable } = data
  data.portal = portal(root, gate, height(gate.x, gate.z))
  data.route = navigation(blocks, bounds, walkable)
  return data
}
const maps = new Map()
let area, enterMap

// The player shares depth, lighting and occluders with the village.
let updateShadow
let player, pos, equipment, isRunning, input
async function initPlayer() {
  const hero = await loadHero()
  player = hero(scene)
  updateShadow = trackShadow(player.root, sun)
  pos = player.root.position
  equipment = wardrobe(hero, (gear) => {
    player.equip(gear)
    area?.battle.equip(player.weapon)
  })
  isRunning = controls(() => area, pos)
  input = bindInput((aim) => {
    const nearby = area.battle.inReach?.()
    const yaw =
      aim?.yaw ?? (nearby ? bearing(nearby) : (input.read()?.yaw ?? player.root.rotation.y))
    attack(yaw)
  })
}
const dir = new V(1, Math.sqrt(2 / 3), 1).normalize()
function resize() {
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  renderer.setPixelRatio(
    Math.min(
      Math.max(devicePixelRatio, 1.4),
      2.5,
      Math.max(1, Math.sqrt(3200000 / (width * height))),
    ),
  )
  renderer.setSize(width, height, false)
  const top = Math.min(8.5, ((area?.bounds.right ?? bounds.right) * height) / width),
    right = (width / height) * top
  Object.assign(camera, { left: -right, right, top, bottom: -top })
  camera.updateProjectionMatrix()
}
resize()
window.addEventListener('resize', resize)
const dialog = document.getElementById('mapDialog'),
  tip = document.querySelector('#tip')
const ray = new T.Raycaster(),
  floor = new T.Plane(new V(0, 1, 0), 0)
let speed = 0
async function buildMap(name, progress) {
  const root = group()
  if (name === villageGate.destination) {
    const [{ hills }, { hunt }] = await Promise.all([
      import('./map/hills.js'),
      import('./monster/hunt.js'),
    ])
    await progress(12)
    const data = await hills(root, progress)
    await progress(85)
    prepare(data)
    data.hunt = hunt(data, pos)
    return data
  }
  const { village } = await import('./map/village.js')
  await progress(12)
  const data = await village(root, progress)
  await progress(86)
  return prepare({
    ...data,
    root,
    bounds,
    height: villageHeight,
    gate: villageGate,
    spawn: [villageGate.x, villageGate.z + 4.5],
    name: '射手村',
    subtitle: 'ARCHER VILLAGE',
    animate: villageAnimation(root, data),
  })
}

// During a transfer the old frame loop stops. Only the active map is
// attached to the scene, so cached maps have no matrix or animation updates.
export async function prepareMap(name, progress, enter) {
  enterMap = enter
  const first = !area
  if (first) {
    await initPlayer()
    await progress(9)
  }
  if (area) {
    area.hunt?.active(false)
    scene.remove(area.root)
  }
  input.clear()
  speed = 0
  let next = maps.get(name)
  if (!next) {
    next = await buildMap(name, progress)
    maps.set(name, next)
  } else await progress(60)
  area = next
  scene.add(area.root)
  renderer.shadowMap.needsUpdate = true
  const [x, z] = first ? [0, 0] : area.spawn
  pos.set(x, area.height(x, z), z)
  if (!first) {
    player.root.rotation.y = area.gate === villageGate ? 0 : Math.PI
    player.stop()
  }
  area.hunt?.active(true)
  area.battle = area.hunt?.battle ?? attacks()
  area.battle.equip(player.weapon)
  showArea(area)
  resize()
  await progress(92)
  // Draw the map, equipped character, labels and minimap under the cover.
  render(0)
  return () => {
    last = performance.now()
    requestAnimationFrame(frame)
  }
}

const resetDialog = document.getElementById('resetDialog')
document.getElementById('reset').onclick = () => resetDialog.showModal()
document.getElementById('cancelReset').onclick = () => resetDialog.close()
document.getElementById('confirmReset').onclick = () => {
  const battle = area.battle
  const hazards = [{ ...area.gate, rad: gateRadius + 0.02 }]
  for (const m of battle?.monsters ?? []) {
    if (m.hp) hazards.push({ x: m.x, z: m.z, rad: contact + 0.02 })
  }
  const safe = area.route.nearestSafe(pos, hazards)
  if (safe) {
    battle?.cancel()
    input.clear()
    speed = 0
    player.stop()
    pos.set(safe.x, area.height(safe.x, safe.z), safe.z)
    follow()
  }
  resetDialog.close()
}
function bearing(point) {
  return Math.atan2(point.x - pos.x, point.z - pos.z)
}
function attack(yaw) {
  tip.style.opacity = 0
  area.battle.attack(yaw)
}
canvas.addEventListener('pointerdown', (e) => {
  if (
    e.button !== 0 ||
    e.pointerType === 'touch' ||
    !area ||
    document.querySelector('dialog[open]')
  )
    return
  const box = canvas.getBoundingClientRect()
  ray.setFromCamera(
    new T.Vector2(
      ((e.clientX - box.left) * 2) / box.width - 1,
      1 - ((e.clientY - box.top) * 2) / box.height,
    ),
    camera,
  )
  const enemy = area.hunt?.pick(ray)
  // Aim relative to the player's projected centre, including at map edges.
  floor.constant = -(pos.y + 0.89)
  const point = enemy ?? ray.ray.intersectPlane(floor, new V())
  if (point) attack(bearing(point))
})

function travel(dt, dir) {
  if (!dir) {
    speed = 0
    return 0
  }
  tip.style.opacity = 0
  const top = moveSpeed(run)
  speed = Math.min(top, speed + (dt * top) / 0.14)
  const x = pos.x,
    z = pos.z
  const travelled = movePlayer(pos, dir, speed * dt, area)
  if (touchesGate(area.gate, x, z, pos.x, pos.z)) {
    enterMap(area.gate.destination)
    return null
  }
  return travelled
}
const ghost = paint.clone()
ghost.transparent = true
ghost.opacity = 0.105
ghost.depthWrite = false
ghost.forceSinglePass = true
function follow() {
  const view = framing(area, pos, camera.right, camera.top)
  const [x, z] = toWorld(view.x, 2 * view.y)
  camera.position.set(x, 0.89, z).addScaledVector(dir, 72)
  camera.lookAt(x, 0.89, z)
  const fight = area.hunt?.battle
  const engaged = fight?.monsters.filter((m) => m.state === 'aggro')
  for (const { obj, x, z, rad, height, base = 0 } of area.props) {
    function blocks(actor, y) {
      const dx = x - actor.x,
        dz = z - actor.z,
        b = (dx + dz) * 0.707,
        w = Math.abs(dx - dz) * 0.707
      return (
        b > 0.04 &&
        w < (height > 4 ? Math.max(rad * 1.25, 2.6) : rad + 0.39) &&
        0.577 * b < height + base - y - 0.1
      )
    }
    const hidden = blocks(pos, pos.y) || engaged?.some((m) => blocks(m, area.height(m.x, m.z)))
    obj.children[0].material = hidden ? ghost : paint
    obj.children[1].visible = !hidden
    if (obj.children[2]) obj.children[2].visible = !hidden
  }
}
function villageAnimation(villageRoot, { time, motors, smoke }) {
  const puff = new T.SphereGeometry(1, 9, 7)
  const wisps = smoke.flatMap((pt) =>
    Array.from({ length: 4 }, (_, j) => {
      const o = new T.Mesh(
        puff,
        new T.MeshBasicMaterial({ color: 0xfffbe5, transparent: true, depthWrite: false }),
      )
      villageRoot.add(o)
      return { pt, j, o }
    }),
  )
  return (t) => {
    time.value = t
    motors.forEach((o) => (o.rotation.z = t * 0.38 + 0.37))
    for (const { pt, j, o } of wisps) {
      const a = (t * 0.37 + j / 4) % 1
      o.position.set(pt.x + a * 0.68, pt.y + a * 1.96, pt.z - a * 0.42)
      o.scale.setScalar(0.12 + 0.29 * a)
      o.material.opacity = 0.42 * (1 - a)
    }
  }
}
const track = minimap(document.getElementById('minimap'))
function updateHud() {
  track(area, pos, player.root.rotation.y)
  area.hunt?.updateHud(camera)
}
let run = 0,
  last = performance.now(),
  t = 0
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  let travelled = 0,
    dir = null
  if (!dialog.open && !equipment.open && !resetDialog.open) {
    run = T.MathUtils.clamp(run + dt * (isRunning() ? 5 : -5), 0, 1)
    dir = input.read()
    travelled = travel(dt, dir)
    if (travelled === null) return
    area.battle.update(dt)
    const yaw = area.battle.aim ?? (travelled > 0 ? dir.yaw : null)
    if (yaw != null) player.face(yaw)
    t += dt
  }
  render(travelled, dir)
  requestAnimationFrame(frame)
}
function render(travelled, dir) {
  area.animate?.(t)
  area.hunt?.animate(t)
  area.portal.update(t)
  player.animate(t, !!dir, travelled, run, area.battle, area.height, dir?.yaw)
  updateShadow()
  follow()
  renderer.render(scene, camera)
  updateHud()
}
if (import.meta.env.DEV)
  window.game = {
    renderer,
    camera,
    get pos() {
      return pos
    },
    get route() {
      return area.route
    },
    get area() {
      return area
    },
    get player() {
      return player
    },
  }
