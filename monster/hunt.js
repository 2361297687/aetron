import * as T from 'three'
import { encounter, maxHealth, punchDamage, collisionDamage } from './combat.js'
import { flowerModel, flowerView } from './flower.js'

// Each hillside has one simulation. The HTML labels share the same projected
// world positions as the moving monsters and are also touch targets.
export function hunt(area, hero) {
  const battle = encounter(area, hero)
  const model = flowerModel()
  const hud = document.getElementById('hunt')
  const health = document.getElementById('health')
  const recovery = document.getElementById('recovery')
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
  const hurt = number()
  hurt.textContent = '−' + collisionDamage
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
    impact.textContent = String(punchDamage)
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
  // A single burst follows the most recent punch, including the finishing hit.
  const burst = new T.Group()
  area.root.add(burst)
  const spike = new T.OctahedronGeometry(1)
  const gold = new T.MeshBasicMaterial({ color: 0xffaf11 })
  const white = new T.MeshBasicMaterial({ color: 0xffffbf })
  for (let i = 0; i < 10; i++) {
    const spark = new T.Mesh(spike, i % 2 ? gold : white)
    const a = (i * Math.PI) / 5 + 0.26
    spark.position.set(Math.cos(a), Math.sin(a), 0.14 * Math.sin(3 * a))
    spark.rotation.z = a
    burst.add(spark)
  }
  function animate(t) {
    const struck = battle.monsters.find((m) => m.hit > 0.1)
    burst.visible = !!struck
    if (struck) {
      const f = (0.36 - struck.hit) / 0.26
      const yaw = Math.atan2(hero.x - struck.x, hero.z - struck.z)
      burst.position.set(
        struck.x + 0.24 + 0.64 * Math.sin(yaw),
        area.height(struck.x, struck.z) + 1.16,
        struck.z + 0.24 + 0.64 * Math.cos(yaw),
      )
      burst.rotation.set(-Math.PI / 6, Math.PI / 4, f * 0.26, 'YXZ')
      for (const [i, spark] of burst.children.entries()) {
        spark.position.setLength(0.17 + f * (i % 2 ? 0.65 : 0.85))
        spark.scale.set((1 - f) * 0.31, (1 - f) * 0.07, 0.04)
      }
    }
    for (const view of views) view.animate(t, battle.target === view.m, area.height)
  }
  let lastHp
  function updateHud(cam) {
    camera = cam
    if (lastHp !== battle.hp) {
      lastHp = battle.hp
      health.style.setProperty('--hp', (battle.hp / maxHealth) * 100 + '%')
      health.querySelector('b').textContent = battle.hp + ' / ' + maxHealth
      recovery.hidden = !!battle.hp
    }
    hurt.hidden = !battle.hit || !battle.hp
    if (!hurt.hidden) {
      place(hurt, hero.x, hero.y + 2.35 + (0.35 - battle.hit) * 1.7, hero.z)
    }
    for (const { root, label, impact, m } of views) {
      const { x, y, z } = root.position
      place(label, x, y, z)
      // Hide clipped nameplates at the viewport edges, particularly on phones.
      const margin = (2 * Math.max(44, innerHeight * 0.063)) / innerWidth
      label.hidden = !m.hp || Math.abs(point.x) > 1 - margin || point.y > 0.8 || point.y < -0.89
      // Keep a nameplate from covering the player's face in a vertical melee.
      if (
        !label.hidden &&
        Math.abs(point.x) * innerWidth < 126 &&
        point.y > -0.04 &&
        point.y < 0.18
      ) {
        label.style.top = '56%'
      }
      label.classList.toggle('hostile', m.state === 'aggro')
      label.classList.toggle('locked', m === battle.target)
      label.style.setProperty('--hp', (m.hp / maxHealth) * 100 + '%')
      impact.hidden = !m.hit
      if (!impact.hidden) {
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
