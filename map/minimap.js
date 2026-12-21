import { trail } from './hill-layout.js'
import { leftBank, rightBank, crossings, lanes, laneX, laneZ } from './layout.js'

const TAU = 2 * Math.PI
const radius = 16
const resolution = 12
const layers = new WeakMap()

function circle(c, x, z, r, col) {
  c.beginPath()
  c.arc(x, z, r, 0, TAU)
  c.fillStyle = col
  c.fill()
}

// Both maps use the same cached terrain. Extend the illustration beyond the
// walkable rectangle so that a player on the boundary still stays centered.
function terrain(area) {
  if (layers.has(area)) return layers.get(area)
  const { bounds, houses, props, ground, height, walkable } = area
  const west = bounds.west - radius,
    north = bounds.north - radius
  const east = bounds.east + radius,
    south = bounds.south + radius
  const image = document.createElement('canvas')
  image.width = (east - west) * resolution
  image.height = (south - north) * resolution
  const c = image.getContext('2d')
  c.scale(resolution, resolution)
  c.translate(-west, -north)
  c.fillStyle = '#9bca49'
  c.fillRect(west, north, east - west, south - north)
  for (let i = 0; i < 2700; i++) {
    const x = (Math.sin(151.4 * i) * (east - west)) / 2 + (east + west) / 2
    const z = (Math.cos(35 * i) * (south - north)) / 2 + (south + north) / 2
    circle(c, x, z, 0.57, '#d3e65555')
  }
  if (ground) {
    for (let z = north; z < south; z += 0.25)
      for (let x = west; x < east; x += 0.25) {
        const d = trail((x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2)
        c.fillStyle = !walkable(x, z)
          ? '#976036'
          : d < 1.07
            ? '#ffe395'
            : height(x, z) > 3.4
              ? '#acd34a'
              : height(x, z) > 1.1
                ? '#92c346'
                : '#7bb239'
        c.fillRect(x, z, 0.28, 0.28)
      }
  } else {
    c.lineWidth = 2.97
    c.strokeStyle = '#ffde8a'
    for (const x of lanes) {
      c.beginPath()
      for (let z = north; z <= south; z++) c.lineTo(laneX(x, z), z)
      c.stroke()
    }
    for (const z of crossings) {
      c.beginPath()
      for (let x = west; x <= east; x++) c.lineTo(x, laneZ(x, z))
      c.stroke()
    }
    c.fillStyle = '#38baf0'
    c.fillRect(leftBank, north, rightBank - leftBank, south - north)
    for (const z of crossings) {
      c.fillStyle = '#a76535'
      c.fillRect(leftBank - 0.5, z - 1.42, rightBank - leftBank + 1, 2.84)
      c.fillStyle = '#e6aa61'
      for (let j = 0; j < 11; j++) c.fillRect(leftBank - 0.4 + j * 0.5, z - 1.2, 0.39, 2.4)
    }
  }
  for (const { x, z, height, rad } of props) {
    if (height < 3 || rad > 1) continue
    circle(c, x, z, 0.98, '#43782c')
    circle(c, x, z - 0.24, 0.86, '#74ab28')
    circle(c, x - 0.29, z - 0.57, 0.43, '#a1d640')
  }
  for (const { x, z, type, label } of houses) {
    const radius = label ? 2.29 : 1.61
    c.save()
    c.translate(x, z)
    c.rotate(-Math.PI / 4)
    c.scale(radius, radius)
    c.fillStyle = '#713b24'
    c.fillRect(-0.79, -0.3, 1.58, 1.12)
    c.fillStyle = '#fff0bf'
    c.fillRect(-0.68, -0.24, 1.36, 0.93)
    c.fillStyle = '#844421'
    c.fillRect(-0.2, 0.03, 0.4, 0.72)
    c.beginPath()
    c.moveTo(-1, -0.03)
    c.lineTo(0, -0.92)
    c.lineTo(1, -0.03)
    c.closePath()
    c.lineWidth = 0.16
    c.lineJoin = 'round'
    c.strokeStyle = '#753b20'
    c.stroke()
    c.fillStyle = ['#ff7815', '#ffca21', '#e84024', '#b5c72b'][type]
    c.fill()
    c.restore()
  }

  const { left, right, top, bottom } = bounds
  c.beginPath()
  c.rect(west, north, east - west, south - north)
  c.rotate(-Math.PI / 4)
  c.rect(left, top, right - left, bottom - top)
  c.fillStyle = '#4b392b80'
  c.fill('evenodd')
  c.setLineDash([0.65, 0.46])
  c.lineWidth = 0.14
  c.strokeStyle = '#fff5ba'
  c.strokeRect(left, top, right - left, bottom - top)
  const result = { image, west, north }
  layers.set(area, result)
  return result
}

export function drawTerrain(c, area) {
  const { image, west, north } = terrain(area)
  c.drawImage(image, west, north, image.width / resolution, image.height / resolution)
}

// In the fixed camera, east points down-right and north points up-right.
export function minimap(canvas) {
  const c = canvas.getContext('2d')
  const center = canvas.width / 2,
    scale = center / radius
  const rim = c.createRadialGradient(center, center, center * 0.78, center, center, center)
  rim.addColorStop(0, '#43240500')
  rim.addColorStop(1, '#43240567')
  let previous, x, z, yaw, route
  return function track(area, player, heading, path) {
    if (previous === area && x === player.x && z === player.z && yaw === heading && route === path)
      return
    previous = area
    x = player.x
    z = player.z
    yaw = heading
    route = path
    c.save()
    c.translate(center, center)
    c.rotate(Math.PI / 4)
    c.scale(scale, scale)
    c.translate(-x, -z)
    drawTerrain(c, area)
    if (path.length) {
      c.beginPath()
      c.moveTo(x, z)
      for (const point of path) c.lineTo(point.x, point.z)
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.strokeStyle = '#60347fcc'
      c.lineWidth = 0.61
      c.stroke()
      c.setLineDash([0.08, 1.01])
      c.strokeStyle = '#fff9fc'
      c.lineWidth = 0.39
      c.stroke()
      const end = path.at(-1)
      circle(c, end.x, end.z, 0.88, '#893980')
      circle(c, end.x, end.z, 0.62, '#fff3a0')
    }
    c.restore()
    c.fillStyle = rim
    c.fillRect(0, 0, canvas.width, canvas.height)
    // Keep the direction to a distant gate visible on the rim.
    const dx = area.gate.x - x,
      dz = area.gate.z - z
    const d = Math.hypot(dx, dz)
    // Leave space for the compass and folded map on the right edge.
    const inset =
      (dx > 0 && Math.abs(dz) < 0.32 * d) || (dz < 0 && Math.abs(dx) < 0.32 * d) ? 60 : 22
    const multiplier = Math.min(scale, (center - inset) / d) * Math.SQRT1_2
    const gx = center + (dx - dz) * multiplier,
      gz = center + (dx + dz) * multiplier
    const size = d > radius ? 14 : 19
    circle(c, gx, gz, size + 2, '#185386')
    circle(c, gx, gz, size, '#fff')
    circle(c, gx, gz, size * 0.79, '#16afff')
    circle(c, gx, gz, size * 0.38, '#c6ffff')
    c.save()
    c.translate(center, center)
    c.rotate(Math.PI * 1.25 - heading)
    c.beginPath()
    c.moveTo(0, -26)
    c.lineTo(16, 17)
    c.lineTo(0, 10)
    c.lineTo(-16, 17)
    c.closePath()
    c.lineJoin = 'round'
    c.lineWidth = 14
    c.strokeStyle = '#452750'
    c.stroke()
    c.lineWidth = 8
    c.strokeStyle = '#fff'
    c.stroke()
    c.fillStyle = '#863ee5'
    c.fill()
    c.restore()
  }
}
