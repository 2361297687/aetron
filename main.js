import { framing, toWorld } from './map/extent.js'
import { controls, showArea } from './ui.js'
import * as T from 'three'
import { contact } from './monster/contact.js'
import { minimap } from './map/minimap.js'
import { portal } from './map/portal.js'
import { villageGate, gateRadius, touchesGate } from './map/gates.js'
import { bounds, bridgeAt } from './map/layout.js'
import { wardrobe } from './character/wardrobe.js'
import { hero, moveSpeed } from './character/player.js'
import { navigation } from './map/navigation.js'
import { PI, TAU, cos, sin, V, group, paint } from './art.js'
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
sun.position.set(-11, 34, 17)
scene.add(sun)
Object.assign(sun.shadow.camera, {
  left: -70,
  right: 70,
  top: 70,
  bottom: -70,
  near: 0.5,
  far: 108,
})
const shadowSize = innerWidth < 760 ? 2048 : 4096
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

// Keep the player legible even behind a fence, an eave, or a canopy.
const actors = new T.Scene()
actors.add(scene.children[0].clone())
const key = sun.clone()
key.castShadow = false
actors.add(key)
const player = hero(actors),
  pos = player.root.position
player.root.traverse((o) => {
  o.castShadow = false
  o.receiveShadow = false
})
const dir = new V(1, Math.sqrt(2 / 3), 1).normalize()
// The player can now reach all four HUD corners. Measure controls only on
// resize or map change, keeping the two lower-right buttons together.
const hudGroups = ['header', 'nav', '#inventory', '#run, #reset'].map((selector, i) => ({
  nodes: [...document.querySelectorAll(selector)],
  upper: i < 2,
}))
function measureHud() {
  for (const g of hudGroups) {
    for (const node of g.nodes) node.style.translate = ''
    const rects = g.nodes.map((node) => node.getBoundingClientRect())
    g.left = Math.min(...rects.map((r) => r.left)) - 16
    g.right = Math.max(...rects.map((r) => r.right)) + 10
    g.top = Math.min(...rects.map((r) => r.top)) - 12
    g.bottom = Math.max(...rects.map((r) => r.bottom)) + 14
    g.shift = 0
  }
}
function avoidHud({ offsetX, offsetY }) {
  const scale = canvas.clientHeight / (2 * camera.top)
  const px = canvas.clientWidth / 2 + offsetX * scale
  const py = canvas.clientHeight / 2 + offsetY * scale
  const pad = scale * 1.13
  for (const g of hudGroups) {
    const overlap =
      px + pad > g.left && px - pad < g.right && py + pad > g.top && py - pad < g.bottom
    const shift = overlap ? Math.round(g.upper ? py + pad - g.top : py - pad - g.bottom) : 0
    if (shift === g.shift) continue
    g.shift = shift
    for (const node of g.nodes) node.style.translate = shift ? '0 ' + shift + 'px' : ''
  }
}
function resize() {
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.max(1, 1900 / width)))
  renderer.setSize(width, height, false)
  const top = Math.min(8.5, ((area?.bounds.right ?? bounds.right) * height) / width),
    right = (width / height) * top
  Object.assign(camera, { left: -right, right, top, bottom: -top })
  camera.updateProjectionMatrix()
  measureHud()
}
resize()
window.addEventListener('resize', resize)
function disc(parent, inner, outer, color, opacity = 1) {
  const mesh = new T.Mesh(
    new T.RingGeometry(inner, outer, 56),
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  )
  parent.add(mesh)
  mesh.rotation.x = -PI / 2
  return mesh
}
const feet = group(scene),
  goal = group(scene)
for (let i = 0; i < 7; i++) disc(feet, 0, 0.19 + i * 0.051, 0x401908, 0.124).scale.y = 0.79
disc(feet, 0.536, 0.57, 0xfff8ab, 0.97)
disc(feet, 0.57, 0.598, 0xffbc25, 0.86)
for (let j = 0; j < 4; j++) {
  const a = PI * 0.25 + (j * PI) / 2,
    m = new T.Mesh(new T.OctahedronGeometry(0.08), new T.MeshBasicMaterial({ color: 0xfff8a7 }))
  m.position.set(0.59 * sin(a), 0, 0.59 * cos(a))
  feet.add(m)
}
disc(goal, 0.32, 0.405, 0xffffff)
disc(goal, 0.411, 0.47, 0xffbc23)
const pointer = new T.Mesh(
  new T.ConeGeometry(0.18, 0.34, 4),
  new T.MeshBasicMaterial({ color: 0xffe244 }),
)
goal.add(pointer)
pointer.rotation.x = PI
const dialog = document.getElementById('mapDialog'),
  tip = document.querySelector('#tip')
const ray = new T.Raycaster(),
  floor = new T.Plane(new V(0, 1, 0), 0)
let path = []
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
    height: (x, z) => (bridgeAt(x, z) ? 0.079 : 0),
    gate: villageGate,
    spawn: [villageGate.x, villageGate.z - 4.5],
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
  if (area) {
    area.hunt?.active(false)
    scene.remove(area.root)
  }
  path = []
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
  if (!first) player.root.rotation.y = Math.PI
  area.hunt?.active(true)
  area.hunt?.battle.equip(player.weapon)
  showArea(area)
  resize()
  align(feet, x, z, 0.034)
  await progress(92)
  // Draw the map, equipped character, labels and minimap under the cover.
  render(0)
  return () => {
    last = performance.now()
    requestAnimationFrame(frame)
  }
}

function align(marker, x, z, lift) {
  const h = area.height
  marker.position.set(x, h(x, z) + lift, z)
  if (!area.ground) marker.rotation.set(0, 0, 0)
  else {
    const up = new V(h(x - 0.2, z) - h(x + 0.2, z), 0.4, h(x, z - 0.2) - h(x, z + 0.2)).normalize()
    marker.quaternion.setFromUnitVectors(new V(0, 1, 0), up)
  }
}
const fighter = {
  walk,
  stop() {
    if (path.length) path = []
  },
  face(yaw) {
    player.root.rotation.y = yaw
  },
}
function go(x, z) {
  area.hunt?.battle.cancel()
  walk(x, z)
}
const resetDialog = document.getElementById('resetDialog')
document.getElementById('reset').onclick = () => resetDialog.showModal()
document.getElementById('cancelReset').onclick = () => resetDialog.close()
document.getElementById('confirmReset').onclick = () => {
  const battle = area.hunt?.battle
  const hazards = [{ ...area.gate, rad: gateRadius + 0.02 }]
  for (const m of battle?.monsters ?? []) {
    if (m.hp) hazards.push({ x: m.x, z: m.z, rad: contact + 0.02 })
  }
  const safe = area.route.nearestSafe(pos, hazards)
  if (safe) {
    battle?.cancel()
    fighter.stop()
    pos.set(safe.x, area.height(safe.x, safe.z), safe.z)
    goal.visible = false
    align(feet, pos.x, pos.z, 0.034)
    follow()
  }
  resetDialog.close()
}
function walk(x, z) {
  path = area.hunt ? area.hunt.battle.pathTo(x, z) : area.route(pos, x, z)
  if (path.length) {
    tip.style.opacity = 0
    align(goal, path.at(-1).x, path.at(-1).z, 0.075)
  }
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary) return
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX / canvas.clientWidth) * 2 - 1,
      1 - (e.clientY / canvas.clientHeight) * 2,
    ),
    camera,
  )
  if (area.hunt?.pick(ray)) return
  if (area.portal.hit(ray)) return go(area.gate.x, area.gate.z)
  const target = area.ground
    ? ray.intersectObject(area.ground, false)[0]?.point
    : ray.ray.intersectPlane(floor, new V())
  if (target) go(target.x, target.z)
})
function travel(distance) {
  let step = distance
  while (step > 0 && path.length) {
    const x = pos.x,
      z = pos.z
    const dest = path[0],
      dx = dest.x - pos.x,
      dz = dest.z - pos.z,
      d = Math.hypot(dx, dz)
    player.root.rotation.y = Math.atan2(dx, dz)
    const requested = Math.min(d, step)
    const allowed = area.hunt?.battle.playerStep(dest, requested) ?? requested
    if (d <= allowed) {
      pos.set(dest.x, 0, dest.z)
      path.shift()
    } else {
      pos.x += (dx * allowed) / d
      pos.z += (dz * allowed) / d
    }
    step -= allowed
    if (touchesGate(area.gate, x, z, pos.x, pos.z)) {
      enterMap(area.gate.destination)
      return null
    }
    if (allowed < requested) {
      // A moving mushroom crossed the planned route. Stop at contact before
      // finding a new way around it, or stay here to strike the target.
      const end = path.at(-1)
      if (area.hunt.battle.target && Math.hypot(end.x - pos.x, end.z - pos.z) < 1.5) fighter.stop()
      else walk(end.x, end.z)
      break
    }
  }
  pos.y = area.height(pos.x, pos.z)
  align(feet, pos.x, pos.z, 0.034)
  return distance - step
}
const ghost = paint.clone()
ghost.transparent = true
ghost.opacity = 0.105
function follow() {
  const view = framing(area, pos, camera.right, camera.top)
  const [x, z] = toWorld(view.x, 2 * view.y)
  camera.position.set(x, 0.89, z).addScaledVector(dir, 72)
  camera.lookAt(x, 0.89, z)
  avoidHud(view)
  const fight = area.hunt?.battle
  const engaged = fight?.monsters.filter((m) => m === fight.target || m.state === 'aggro')
  for (const { obj, x, z, rad, height, base = 0 } of area.props) {
    function blocks(actor, y) {
      const dx = x - actor.x,
        dz = z - actor.z,
        b = (dx + dz) * 0.707,
        w = Math.abs(dx - dz) * 0.707
      return (
        b > 0.04 &&
        w < (height > 4 ? Math.max(rad * 1.4, 2.6) : rad + 0.39) &&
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
const gateName = document.getElementById('gateName')
const screenPoint = new T.Vector3()
function updateHud() {
  track(area, pos, player.root.rotation.y, path)
  area.hunt?.updateHud(camera)
  screenPoint.copy(area.portal.label).project(camera)
  const x = (1 + screenPoint.x) * canvas.clientWidth * 0.5
  const y = (1 - screenPoint.y) * canvas.clientHeight * 0.5
  // Hide the label while the player is walking behind it.
  screenPoint.copy(pos).project(camera)
  gateName.hidden =
    Math.abs(x - ((1 + screenPoint.x) * canvas.clientWidth) / 2) < 0.09 * canvas.clientHeight &&
    Math.abs(y - ((1 - screenPoint.y) / 2 - 0.05) * canvas.clientHeight) <
      0.08 * canvas.clientHeight
  gateName.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)'
}
const equipment = wardrobe((gear) => {
  player.equip(gear)
  area?.hunt?.battle.equip(player.weapon)
})
const isRunning = controls(() => area, pos, go)
let run = 0,
  last = performance.now(),
  t = 0
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  let travelled = 0
  if (!dialog.open && !equipment.open && !resetDialog.open) {
    run = T.MathUtils.clamp(run + dt * (isRunning() ? 5 : -5), 0, 1)
    area.hunt?.battle.update(dt, fighter)
    travelled = travel(dt * moveSpeed(run))
    if (travelled === null) return
    t += dt
  }
  render(travelled)
  requestAnimationFrame(frame)
}
function render(travelled) {
  area.animate?.(t)
  area.hunt?.animate(t)
  area.portal.update(t)
  player.animate(t, path.length > 0, travelled, run, area.hunt?.battle)
  goal.visible = path.length > 0 && !area.hunt?.battle.target
  pointer.position.y = 0.48 + 0.12 * sin(t * 6)
  follow()
  renderer.autoClear = true
  renderer.render(scene, camera)
  renderer.autoClear = false
  renderer.clearDepth()
  renderer.render(actors, camera)
  updateHud()
}
if (import.meta.env.DEV)
  window.game = {
    renderer,
    camera,
    pos,
    get route() {
      return area.route
    },
    get area() {
      return area
    },
    go,
    get path() {
      return path
    },
  }
