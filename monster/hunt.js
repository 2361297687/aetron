import * as T from 'three'
import { encounter, maxHealth } from './combat.js'
import { flowerModel, flowerView } from './flower.js'

// In a head-on fight the cap can completely cover the hands and face.
// Fade just the overlapping area, retaining the enemy silhouette and depth.
function guardMaterial(source, hero) {
  const material = source.clone()
  material.transparent = true
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    shader.uniforms.heroPosition = { value: hero }
    shader.vertexShader =
      'uniform vec3 heroPosition; varying vec2 offsetToHero;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        offsetToHero = mvPosition.xy - (viewMatrix * vec4(heroPosition + vec3(0.,1.13,0.),1.)).xy;`,
      )
    shader.fragmentShader =
      'varying vec2 offsetToHero;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        diffuseColor.a *= mix(.12, 1., smoothstep(.39, .76, length(offsetToHero)));
        #include <opaque_fragment>`,
      )
  }
  return material
}

// Each hillside has one simulation. The HTML labels share the same projected
// world positions as the moving monsters and are also touch targets.
export function hunt(area, hero) {
  const battle = encounter(area, hero)
  const flower = flowerModel()
  const solid = flower.model.children.map((mesh) => mesh.material)
  const faded = solid.map((material) => guardMaterial(material, hero))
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
    const view = flowerView(area.root, flower, m, index)
    const label = document.createElement('button')
    label.className = 'enemy'
    label.type = 'button'
    label.innerHTML = '<span>Lv.10</span> 花蘑菇<i></i>'
    label.ariaLabel = '攻击 10 级花蘑菇'
    label.onclick = () => battle.attack(Math.atan2(m.x - hero.x, m.z - hero.z))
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
    return hit ? battle.monsters[hit.object.userData.enemy] : null
  }
  function animate(t) {
    const target = battle.aim === null ? null : battle.inReach(battle.aim)
    for (const view of views) {
      const { m, body } = view
      view.animate(t, target === m, area.height)
      view.label.classList.toggle('locked', m === target)
      const dx = m.x - hero.x,
        dz = m.z - hero.z
      const inFront = dx + dz > 0 && Math.hypot(dx, dz) < 3
      const [paint, ink] = battle.combat && inFront ? faded : solid
      const [surface, outline, face] = body.children
      surface.material = face.material = paint
      outline.material = ink
    }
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
      label.style.setProperty('--hp', (m.hp / maxHealth) * 100 + '%')
      impact.hidden = !m.hit
      if (!impact.hidden) {
        impact.textContent = String(m.lastDamage)
        place(impact, x, y + 2.02 + (0.36 - m.hit) * 2.5, z)
        // Send damage numbers to the side when looking straight down the attack line.
        const dx = ((point.x - hx) * innerWidth) / 2
        const gap = 19 + (0.54 * innerWidth * cam.zoom) / (cam.right - cam.left)
        if (battle.combat && Math.abs(dx) < gap) {
          const side = dx < 0 ? -1 : 1
          impact.style.left = ((1 + hx) * innerWidth) / 2 + side * gap + 'px'
        }
      }
    }
  }
  function active(show) {
    battle.reset()
    hud.hidden = !show
  }
  return { battle, pick, animate, updateHud, active }
}
