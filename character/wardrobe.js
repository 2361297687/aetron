import * as T from 'three'
import { hero } from './player.js'
import { items, capacity, inventory } from './inventory.js'
import { weapons } from './weapons.js'

const storageKey = 'aetron.gear.v1'
const $ = (id) => document.getElementById(id)

// Render only the character when an item or the viewing angle changes.
function portrait(canvas) {
  const scene = new T.Scene()
  const key = new T.DirectionalLight(0xfff5e3, 2.21)
  key.position.set(-3, 6, 5)
  scene.add(key, new T.HemisphereLight(0xfff6ed, 0xffdbc4, 1.85))
  const model = hero(scene)
  const camera = new T.OrthographicCamera(-1, 1, 1.09, -1.09, 0.1, 12)
  camera.position.set(0, 1.68, 6)
  camera.lookAt(0, 0.93, 0)
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(2, Math.max(devicePixelRatio, 1.5)))
  const size = new T.Vector2()
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.getSize(size)
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false)
    camera.top = Math.max(1.09, (0.95 * h) / w)
    camera.bottom = -camera.top
    camera.right = (camera.top * w) / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  new ResizeObserver(draw).observe(canvas)
  let origin, yaw
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    origin = e.clientX
    yaw = model.root.rotation.y
  }
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    model.root.rotation.y = yaw + (e.clientX - origin) * 0.024
    draw()
  }
  canvas.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      model.root.rotation.y += e.key === 'ArrowLeft' ? -0.3 : 0.3
      draw()
    }
  }
  return (gear) => {
    model.equip(gear)
    model.pose(0, 0, 0)
    draw()
  }
}

export function wardrobe(onChange) {
  const panel = $('wardrobe'),
    gear = $('gear'),
    bag = $('bag')
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storageKey))
  } catch {
    /* Storage may be disabled. */
  }
  const state = inventory(saved)
  let selected = items[0],
    showCharacter,
    lastClick
  const icon = (item) =>
    '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#icon-' + item.id + '"/></svg>'
  function cell(parent, item) {
    const button = document.createElement(item ? 'button' : 'div')
    button.className = 'cell'
    parent.append(button)
    if (!item) return
    button.title = item.name
    button.innerHTML = icon(item) + (parent === gear ? '<span>' + item.type + '</span>' : '')
    button.onclick = (e) => {
      const double =
        lastClick?.button === button && (e.detail === 2 || e.timeStamp - lastClick.time < 450)
      selected = item
      if (double || (e.detail === 0 && e.isTrusted)) {
        toggle()
      } else {
        lastClick = { button, time: e.timeStamp }
        update()
      }
    }
    return button
  }
  const cells = items.map((item) => ({ item, slot: cell(gear, item), storage: cell(bag, item) }))
  for (let i = items.length; i < capacity; i++) cell(bag)
  function update() {
    for (const { item, slot, storage } of cells) {
      const worn = state.wearing(item)
      for (const button of [slot, storage]) {
        const active = button === slot ? worn : !worn
        button.disabled = !active
        button.setAttribute('aria-pressed', String(active && selected === item))
        button.setAttribute(
          'aria-label',
          active ? item.type + ' · ' + item.name : button === slot ? item.type + '未装备' : '空格',
        )
        button.title = active ? item.name : ''
      }
    }
    const worn = state.wearing(selected)
    $('itemName').textContent = selected.name
    $('itemType').textContent =
      selected.type +
      ' · ' +
      (selected.slot === 'weapon' ? '伤害 ' + weapons[selected.id].damage : '外观') +
      (worn ? ' · 已穿戴' : '')
    $('useItem').textContent = worn ? '卸下' : '穿戴'
    $('bagCount').textContent = state.bag.filter(Boolean).length + ' / ' + capacity
  }
  function toggle() {
    lastClick = null
    state.toggle(selected)
    onChange(state.equipped)
    showCharacter(state.equipped)
    update()
    const { slot, storage } = cells.find((c) => c.item === selected)
    const moved = state.wearing(selected) ? slot : storage
    moved.focus({ preventScroll: true })
    try {
      localStorage.setItem(storageKey, JSON.stringify(state.equipped))
    } catch {
      /* Retain in memory. */
    }
  }
  function open() {
    lastClick = null
    panel.showModal()
    update()
    showCharacter ??= portrait($('mannequin'))
    showCharacter(state.equipped)
  }
  $('useItem').onclick = toggle
  $('inventory').onclick = open
  $('closeGear').onclick = () => panel.close()
  panel.onclick = (e) => {
    if (e.target !== panel) return
    const rect = panel.getBoundingClientRect()
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      panel.close()
  }
  window.addEventListener('keydown', (e) => {
    if (document.getElementById('game').inert) return
    if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (panel.open) panel.close()
    else if (!document.querySelector('dialog[open]')) open()
  })
  onChange(state.equipped)
  return panel
}
