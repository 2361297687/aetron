import { toWorld } from './map/extent.js'
import { drawTerrain } from './map/minimap.js'

export function showArea({ name, subtitle, ground }) {
  document.title = name + ' · ' + subtitle
  document.querySelector('header h1').textContent = name
  document.querySelector('header small').textContent = subtitle
  document.querySelector('#mapDialog h2').textContent = name + '地图'
  document.querySelector('#mapDialog p').textContent = ground
    ? '点击地图自动寻路 · 光圈可返回射手村'
    : '点击地图自动寻路 · 点房屋前往门口'
  const atlas = document.getElementById('atlas')
  atlas.title = atlas.ariaLabel = '打开' + name + '地图'
  document.getElementById('world').ariaLabel = name + '，点击地面移动'
}
export function controls(current, player, go) {
  const $ = (id) => document.getElementById(id),
    map = $('map'),
    dialog = $('mapDialog'),
    ctx = map.getContext('2d')
  let unit, ox, oz, lots, gateLabelWidth, labelSide
  const k = Math.SQRT1_2
  function project({ x, z }) {
    return [ox + (x - z) * k * unit, oz + (x + z) * k * unit]
  }
  function drawMap() {
    const { bounds, houses, gate } = current()
    const { left: west, right: east, top: north, bottom: south } = bounds
    unit = Math.min((map.width - 72) / (east - west), (map.height - 72) / (south - north))
    ox = map.width / 2 - (unit * (west + east)) / 2
    oz = map.height / 2 - (unit * (north + south)) / 2
    lots = houses.filter(({ x, z }) => bounds.contains(x, z))
    const c = ctx
    const circle = (x, z, r, col) => {
      c.beginPath()
      c.arc(x, z, r, 0, 2 * Math.PI)
      c.fillStyle = col
      c.fill()
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#f7dc9e'
    c.fillRect(0, 0, map.width, map.height)
    c.save()
    c.translate(ox, oz)
    c.scale(unit, unit)
    c.beginPath()
    c.roundRect(west, north, east - west, south - north, 0.66)
    c.clip()
    c.rotate(Math.PI / 4)
    drawTerrain(c, current())
    c.restore()
    c.font = 'bold 29px sans-serif'
    c.lineWidth = 7
    c.textAlign = 'center'
    c.strokeStyle = '#663b21'
    c.fillStyle = '#fff5cb'
    c.lineJoin = 'round'
    for (const { x, z, label } of lots) {
      if (!label) continue
      const [px, py] = project({ x, z })
      c.strokeText(label, px, py + 12)
      c.fillText(label, px, py + 12)
    }
    const [gx, gz] = project(gate)
    circle(gx, gz, 26, '#20528a')
    circle(gx, gz, 22, '#ffffff')
    circle(gx, gz, 18, '#28b5fc')
    circle(gx, gz, 9, '#edffff')
    c.strokeStyle = '#235386'
    c.fillStyle = '#ffffff'
    gateLabelWidth = c.measureText(gate.destination).width
    labelSide = gx > map.width / 2 ? -1 : 1
    c.textAlign = labelSide < 0 ? 'right' : 'left'
    c.strokeText(gate.destination, gx + labelSide * 35, gz + 10)
    c.fillText(gate.destination, gx + labelSide * 35, gz + 10)
    const [u, v] = project(player)
    circle(u, v, 23, '#4a2655')
    circle(u, v, 19, '#fffcec')
    circle(u, v, 14, '#8a4adf')
  }
  $('atlas').onclick = () => {
    drawMap()
    dialog.showModal()
  }
  dialog.querySelector('button').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  map.onclick = (e) => {
    const rect = map.getBoundingClientRect()
    dialog.close()
    const u = (((e.clientX - rect.left) * map.width) / rect.width - ox) / unit
    const v = (((e.clientY - rect.top) * map.height) / rect.height - oz) / unit
    const [x, z] = toWorld(u, v)
    const { gate } = current()
    const [gx, gz] = project(gate)
    const dx = (ox + u * unit - gx) * labelSide,
      dz = oz + v * unit - gz
    if (Math.hypot(dx, dz) < 36 || (dx >= 26 && dx < gateLabelWidth + 45 && Math.abs(dz) < 21))
      return go(gate.x, gate.z)
    const house = lots.find((h) => Math.hypot(h.x - x, h.z - z) < 2.2)
    if (house) go(...house.door)
    else go(x, z)
  }
  const full = $('full')
  if (!document.fullscreenEnabled) full.hidden = true
  full.onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  let ctxAudio, timer
  const notes = [
    72, 76, 79, 83, 81, 79, 76, 0, 74, 77, 81, 84, 83, 79, 76, 0, 72, 74, 76, 79, 74, 72, 69, 0, 67,
    69, 72, 76, 74, 0, 72, 0,
  ]
  function chime(note, dur, gain) {
    const a = ctxAudio,
      w = a.createOscillator(),
      g = a.createGain(),
      t = a.currentTime
    w.frequency.value = 440 * 2 ** ((note - 69) / 12)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.022)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    w.connect(g).connect(a.destination)
    w.start(t)
    w.stop(t + dur)
  }
  $('music').onclick = () => {
    if (timer) {
      clearInterval(timer)
      timer = null
      ctxAudio.suspend()
    } else {
      ctxAudio ??= new AudioContext()
      ctxAudio.resume()
      let n = 0
      const beat = () => {
        if (n % 4 === 0) chime([48, 45, 50, 43, 48, 41, 45, 43][n / 4], 2.4, 0.09)
        if (notes[n]) chime(notes[n], 1.4, 0.066)
        n = (n + 1) % 32
      }
      beat()
      timer = setInterval(beat, 365)
    }
    $('mute').style.display = timer ? 'none' : ''
    $('music').title = $('music').ariaLabel = timer ? '关闭音乐' : '开启音乐'
  }

  const runButton = $('run')
  let autoRun = false,
    shiftHeld = false
  const isRunning = () => autoRun || shiftHeld
  function showMode() {
    runButton.ariaPressed = String(isRunning())
    runButton.title = autoRun ? '切换为行走' : '开启奔跑，也可按住 Shift 临时奔跑'
  }
  runButton.onclick = () => {
    autoRun = !autoRun
    showMode()
  }
  function updateShift(e) {
    if (e.key === 'Shift' && !e.repeat) {
      shiftHeld = e.shiftKey
      showMode()
    }
  }
  window.addEventListener('keydown', updateShift)
  window.addEventListener('keyup', updateShift)
  window.addEventListener('blur', () => {
    shiftHeld = false
    showMode()
  })
  showMode()
  return isRunning
}
