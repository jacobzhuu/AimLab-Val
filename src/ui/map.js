import {
  crates,
  pierDecks,
  stairs,
  yard,
  hall,
  loft,
  loading,
  dial,
  divider,
  bench,
  floaters,
} from '../arena/layout.js'
import { roof, roofRows, shed, warehouse } from '../arena/structure.js'
import { hallX, hallYaw, hallZ } from '../arena/walk.js'

const size = 1024
const ink = '#0b1b29'
const white = '#f5f1e2'
const mint = '#6df2cc'
const amber = '#ffcf81'
const muted = '#a2b9c5'
const tau = 2 * Math.PI

// Use the same floor coordinates as movement. Only the player and bots come
// from world space. For a custom scene the floor plan is deliberately omitted.
export function drawMap(canvas, camera, obstacles = [], customMap = false) {
  if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size
  const g = canvas.getContext('2d')
  const angle = customMap ? 0 : hallYaw
  const c = Math.cos(angle),
    s = Math.sin(angle)
  function local(x, z) {
    if (customMap) return [x, z]
    const dx = x - hallX,
      dz = z - hallZ
    return [c * dx - s * dz, s * dx + c * dz]
  }
  const player = local(camera.position.x, camera.position.z)
  const bots = obstacles.map(([x, z]) => local(x, z))
  const heading = angle - camera.rotation.y

  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = ink
  g.fillRect(0, 0, size, size)
  const scale = customMap ? 29 : 17.4
  g.setTransform(scale, 0, 0, scale, size / 2, customMap ? 324 : 229)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  function path(points, color, width, fill) {
    g.beginPath()
    for (const [x, z] of points) g.lineTo(x, z)
    if (fill) {
      g.closePath()
      g.fillStyle = fill
      g.fill()
    }
    if (color) {
      g.strokeStyle = color
      g.lineWidth = width
      g.stroke()
    }
  }
  function box(x, z, w, d, fill, stroke, width = 0.08) {
    g.fillStyle = fill
    g.fillRect(x - w / 2, z - d / 2, w, d)
    if (stroke) {
      g.strokeStyle = stroke
      g.lineWidth = width
      g.strokeRect(x - w / 2, z - d / 2, w, d)
    }
  }
  function circle(x, z, radius, fill, stroke, width = 0.1) {
    g.beginPath()
    g.arc(x, z, radius, 0, tau)
    g.fillStyle = fill
    g.fill()
    if (stroke) {
      g.lineWidth = width
      g.strokeStyle = stroke
      g.stroke()
    }
  }
  function label(text, x, z, color = white, height = 1.34) {
    // Measure type in backing pixels to avoid minimum browser font sizes.
    g.save()
    g.translate(x, z)
    g.scale(1 / scale, 1 / scale)
    g.fillStyle = color
    g.font = '600 ' + height * scale + 'px "Rajdhani","PingFang SC","Microsoft Yahei",sans-serif'
    g.fillText(text, 0, 0)
    g.restore()
  }

  for (let i = -24; i <= 40; i += 2) {
    const tint = i % 10 === 0 ? '#1c3343' : '#132a39'
    path(
      [
        [i, -12],
        [i, 40],
      ],
      tint,
      0.042,
    )
    path(
      [
        [-24, i],
        [24, i],
      ],
      tint,
      0.042,
    )
  }
  if (!customMap) {
    const { wall, mouth, gate, quay, radius } = yard
    const { east, west, back, rear } = hall
    const boundary = '#98b6c7'
    path(
      [
        [west, back],
        [east, back],
        [east, rear],
        [mouth, rear],
        [mouth, wall],
        [7, wall],
        [7, 19.4],
        [9, 19.4],
        [9, 22.84],
        [7, 22.84],
        [7, quay],
        [-7, quay],
        [-7, wall],
        [-mouth, wall],
        [-mouth, rear],
        [west, rear],
      ],
      boundary,
      0.18,
      '#22394a',
    )
    for (const [x, z, w, d] of pierDecks) box(x, z, w, d, '#31585d', '#75afaa')
    box(gate, quay, 2 * radius, 0.36, '#31585d')
    box(...bench.slice(0, 4), '#526e7c')
    for (const [x, , z, w] of floaters) circle(x, z, Math.max(0.24, w * 0.21), amber)
    box(
      (west + loading.lip) / 2,
      (back + loading.ramp) / 2,
      loading.lip - west,
      loading.ramp - back,
      '#325461',
      muted,
    )
    const a = stairs
    box((loft.face + east) / 2, (back + loft.end) / 2, east - loft.face, loft.end - back, '#325461', muted)
    const u = (a.left + a.turn) / 2,
      v = (a.back + a.landing) / 2
    box(u, (a.front + a.back) / 2, a.turn - a.left, a.front - a.back, '#314c5d', muted)
    box((a.turn + a.right) / 2, v, a.right - a.turn, a.landing - a.back, '#314c5d', muted)
    path(
      [
        [u, a.front + 0.25],
        [u, v],
        [17, v],
      ],
      mint,
      0.12,
    )
    path(
      [
        [16.45, v - 0.46],
        [17, v],
        [16.45, v + 0.46],
      ],
      mint,
      0.12,
    )
    for (const [x, z, w] of crates) {
      box(x, z, w, 0.84 * w, '#395061', '#607d8e')
      path(
        [
          [x - 0.32 * w, z - 0.32 * w],
          [x + 0.32 * w, z + 0.32 * w],
        ],
        '#607d8e',
        0.08,
      )
    }
    for (const z of loft.windows) box(loft.face, z, 0.15, 2.38, mint)
    box(0, 7.81, divider.half * 2, 0.53, '#526e7c', '#89a5b2')
    for (const side of [-1, 1]) box(side * 5.46, 8.86, 5.75, 1.16, '#425b69')
    box(0, 8.12, 5.3, 2.17, '#164c50', mint, 0.12)
    label('控制台', 0, 8.12, mint, 1.21)
    label('训练区', 0, 3.7)
    label('装卸台', -16.45, 4.4, muted, 1.18)
    label('楼梯', 13.3, -5.7, muted, 1.2)
    label('二楼', 18.44, 1.36, white, 1.1)
    label('拱廊', 0, 16.5, muted, 1.18)
    label('庭院', 0, 21.12)
    label('码头', 6.6, 36.4, white, 1.17)
    if (camera.position.y > 7.5) {
      box(shed.x - 0.51, shed.z, 3.19, 2 * shed.half, '#7d543e', amber)
      box(warehouse.x, warehouse.z - 0.77, warehouse.width, warehouse.length, '#7d543e', amber)
      if (camera.position.y > roof.top) {
        const opening = roofRows.filter((row) => row.right !== null)
        box(0, 2, 42, 25, '#4c4038', muted)
        path(
          [...opening.map((row) => [row.left, row.z]), ...opening.reverse().map((row) => [row.right, row.z])],
          amber,
          0.11,
          ink,
        )
        label('屋顶破口', 5.1, 4.8, amber, 0.94)
      }
    }
    circle(dial.x, dial.z, 0.81, ink, amber, 0.14)
    circle(dial.x, dial.z, 0.45, amber)
    circle(dial.x, dial.z, 0.17, ink)
    circle(-19.9, 22.3, 0.45, mint)
    label('你的位置', -15.79, 22.3, muted, 1.22)
    circle(-19.9, 25.15, 0.39, amber, '#fff0c4')
    label('训练靶机', -15.79, 25.15, muted, 1.22)
    label('5 m', 16.41, 26.3, muted, 1.25)
    path(
      [
        [13.91, 27.46],
        [13.91, 28.05],
        [18.91, 28.05],
        [18.91, 27.46],
      ],
      muted,
      0.12,
    )
    path(
      [
        [16.41, 28.05],
        [16.41, 27.72],
      ],
      muted,
      0.12,
    )
  } else {
    label('自定义地图', 0, -8, white, 1.24)
    label('仅标注当前位置和训练靶机', 0, 20.76, muted, 0.98)
  }

  // Heading and field of view follow the actual camera, including zoom.
  const halfFov = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)
  g.save()
  g.translate(...player)
  g.rotate(heading)
  const glow = g.createRadialGradient(0, 0, 0.5, 0, 0, 4.9)
  glow.addColorStop(0, '#6df2cc75')
  glow.addColorStop(1, '#6df2cc00')
  g.fillStyle = glow
  g.beginPath()
  g.moveTo(0, 0)
  g.arc(0, 0, 4.9, -Math.PI / 2 - halfFov, -Math.PI / 2 + halfFov)
  g.fill()
  g.restore()
  for (const [x, z] of bots) {
    circle(x, z, 0.47, ink)
    circle(x, z, 0.33, amber, '#ffedcb', 0.07)
  }
  g.save()
  g.translate(...player)
  g.rotate(heading)
  circle(0, 0, 1.01, '#0b1b29dc', mint, 0.07)
  path(
    [
      [0, -0.81],
      [0.65, 0.58],
      [0, 0.31],
      [-0.65, 0.58],
    ],
    null,
    0,
    mint,
  )
  g.restore()
  g.restore()
}
