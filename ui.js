export function controls({ houses, props }, player, go) {
  const $ = (id) => document.getElementById(id),
    map = $('map'),
    dialog = document.querySelector('dialog'),
    ctx = map.getContext('2d')
  function drawMap() {
    const c = ctx
    const circle = (x, z, r, col) => {
      c.beginPath()
      c.arc(x, z, r, 0, 2 * Math.PI)
      c.fillStyle = col
      c.fill()
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#f7dc9e'
    c.fillRect(0, 0, 1080, 900)
    c.translate(540, 450)
    c.scale(25, 25)
    c.translate(-3.5, 0)
    c.fillStyle = '#9bca49'
    c.fillRect(-16.5, -16.5, 40, 33)
    for (let i = 0; i < 320; i++) {
      const x = Math.sin(151.4 * i) * 19 + 3.5,
        z = Math.cos(35 * i) * 15.6
      circle(x, z, 0.51, '#d3e65555')
    }
    c.fillStyle = '#ffde8a'
    for (let x of [0, 18]) c.fillRect(x - 1.4, -16.5, 2.8, 33)
    c.fillRect(-16.5, -1.35, 40, 2.7)
    c.fillStyle = '#38baf0'
    c.fillRect(8.9, -16.5, 4.6, 33)
    c.fillStyle = '#a76535'
    c.fillRect(8.41, -1.42, 5.6, 2.84)
    for (let j = 0; j < 11; j++) {
      c.fillStyle = '#e6aa61'
      c.fillRect(8.51 + j * 0.5, -1.2, 0.39, 2.4)
    }
    for (const { x, z, height, rad } of props) {
      if (height < 3 || rad > 1) continue
      circle(x, z, 1.22, '#43782c')
      circle(x, z - 0.24, 1.08, '#74ab28')
      circle(x - 0.31, z - 0.57, 0.51, '#a1d640')
    }
    for (const { x, z, type } of houses) {
      circle(x, z + 0.24, 2.32, '#78391b')
      circle(x, z, 2.2, type === 1 ? '#ffca21' : '#f96213')
      circle(x - 0.6, z - 0.85, 0.64, '#fff0a0')
      circle(x + 0.99, z - 0.48, 0.39, '#fff0a0')
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.font = 'bold 28px sans-serif'
    c.lineWidth = 7
    c.textAlign = 'center'
    c.strokeStyle = '#663b21'
    c.fillStyle = '#fff5cb'
    c.lineJoin = 'round'
    for (const [x, z, label] of [
      [-9, -9, '风车牧场'],
      [-6, 2.6, '黄菇小屋'],
      [2.6, -6, '橙菇小屋'],
      [11.2, 0, '木桥'],
      [18.6, -8.7, '河畔风车'],
      [-10.7, 10.9, '林间小屋'],
      [18.2, 9.2, '红菇小屋'],
    ]) {
      c.strokeText(label, 452.5 + x * 25, 465 + z * 25)
      c.fillText(label, 452.5 + x * 25, 465 + z * 25)
    }
    const u = 452.5 + player.x * 25,
      v = 450 + player.z * 25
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
    go(
      ((e.clientX - rect.left) / rect.width) * 43.2 - 18.1,
      ((e.clientY - rect.top) / rect.height) * 36 - 18,
    )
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
