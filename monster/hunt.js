import * as T from 'three'
import { encounter, maxHealth } from './combat.js'
import { flowerModel, flowerView } from './flower.js'

// Each hillside has one simulation. The HTML labels share the same projected
// world positions as the moving monsters and are also touch targets.
export function hunt(area, hero) {
  const battle = encounter(area, hero)
  const model = flowerModel()
  const hud = document.getElementById('hunt')
  const point = new T.Vector3()
  function place(node, x, y, z) {
    point.set(x, y, z).project(camera)
    node.style.left = (1 + point.x) * 50 + '%'
    node.style.top = (1 - point.y) * 50 + '%'
  }
  let camera
  function number() {
    const node = document.createElement('strong')
    node.className = 'damage'
    hud.append(node)
    return node
  }
  const views = battle.monsters.map((m, index) => {
    const view = flowerView(area.root, model, m, index)
    const label = document.createElement('button')
    label.className = 'enemy'
    label.type = 'button'
    label.innerHTML = '<span>Lv.10</span> 花蘑菇<i></i>'
    label.ariaLabel = '攻击 10 级花蘑菇'
    label.onclick = () => battle.select(m)
    hud.append(label)
    const impact = number()
    view.body.children[0].userData.enemy = index
    return { ...view, label, impact, m }
  })
  const surfaces = views.map((view) => view.body.children[0])
  function pick(ray) {
    const hit = ray
      .intersectObjects(surfaces, false)
      .find((hit) => battle.monsters[hit.object.userData.enemy].hp > 0)
    if (!hit) return false
    battle.select(battle.monsters[hit.object.userData.enemy])
    return true
  }
  function animate(t) {
    for (const view of views) view.animate(t, battle.target === view.m, area.height)
  }
  function updateHud(cam) {
    camera = cam
    point.copy(hero).project(camera)
    const hx = point.x,
      hy = point.y
    for (const { root, label, impact, m } of views) {
      const { x, y, z } = root.position
      place(label, x, y, z)
      // Hide clipped nameplates at the viewport edges, particularly on phones.
      const margin = (2 * Math.max(44, innerHeight * 0.063)) / innerWidth
      label.hidden = !m.hp || Math.abs(point.x) > 1 - margin || point.y > 0.8 || point.y < -0.89
      // Keep a nameplate from covering the player's face in a vertical melee.
      if (
        !label.hidden &&
        Math.abs(point.x - hx) * innerWidth < 126 &&
        point.y > hy + 0.05 &&
        point.y < hy + 0.27
      ) {
        label.style.top = (1 - hy) * 50 + 1 + '%'
      }
      label.classList.toggle('hostile', m.state === 'aggro')
      label.classList.toggle('locked', m === battle.target)
      label.style.setProperty('--hp', (m.hp / maxHealth) * 100 + '%')
      impact.hidden = !m.hit
      if (!impact.hidden) {
        impact.textContent = String(m.lastDamage)
        place(impact, x, y + 2.02 + (0.36 - m.hit) * 2.5, z)
      }
    }
  }
  function active(show) {
    battle.reset()
    hud.hidden = !show
  }
  return { battle, pick, animate, updateHud, active }
}
