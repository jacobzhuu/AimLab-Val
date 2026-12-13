import { crates, platforms, stairs, yard } from './layout.js'
import { hallX, hallYaw, hallZ } from './walk.js'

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
  const scale = customMap ? 29 : 22
  g.setTransform(scale, 0, 0, scale, size / 2, customMap ? 324 : 194)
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
    const { wall, mouth, half, back } = yard
    const boundary = '#98b6c7'
    const plan = [
      [-18, -6.5],
      [18, -6.5],
      [18, wall],
      [half, wall],
      [half, back],
      [-half, back],
      [-half, wall],
      [-18, wall],
    ]
    path(plan, boundary, 0.18, '#22394ae8')
    box(0, (wall + back) / 2, half * 2 - 0.2, back - wall - 0.18, '#163c40')
    box(0, 0.2, 14, 12.95, '#294659')
    for (const side of [-1, 1]) {
      path(
        [
          [7 * side, -6.35],
          [7 * side, 6.7],
        ],
        '#89aaae',
        0.08,
      )
      path(
        [
          [mouth * side, wall],
          [half * side, wall],
        ],
        boundary,
        0.24,
      )
      for (const z of [7.45, 9.1]) {
        path(
          [
            [14.5 * side, z + 0.5],
            [15.1 * side, z],
            [15.7 * side, z + 0.5],
          ],
          '#669396',
          0.15,
        )
      }
    }
    for (const [x, z, w] of crates) {
      const r = w * 0.32
      box(x, z, w, 0.84 * w, '#395061', '#607d8e')
      path(
        [
          [x - r, z - r],
          [x + r, z + r],
        ],
        '#607d8e',
        0.08,
      )
    }

    // Half-turn staircase and the upper walkway above the eastern aisle.
    const a = stairs
    box(
      (a.end + a.wall) / 2,
      (a.back + a.balcony) / 2,
      a.wall - a.end,
      a.balcony - a.back,
      '#325461',
      '#80a6aa',
    )
    box((a.landing + a.end) / 2, a.split, a.end - a.landing, a.front - a.back, '#314c5d', muted)
    for (let j = 0; j < a.steps; j += 2) {
      const x = a.start + (j * (a.end - a.start)) / a.steps
      path(
        [
          [x, a.back],
          [x, a.front],
        ],
        '#658392',
        0.07,
      )
    }
    path(
      [
        [a.end, a.split],
        [a.start, a.split],
      ],
      muted,
      0.09,
    )
    path(
      [
        [15.9, -3.2],
        [11.1, -3.2],
        [11.1, -5.07],
        [16.35, -5.07],
      ],
      mint,
      0.13,
    )
    path(
      [
        [15.81, -5.55],
        [16.35, -5.07],
        [15.81, -4.59],
      ],
      mint,
      0.13,
    )
    label('楼梯', 12.48, -1, muted, 1.2)
    label('看', 16.44, 0.08, white, 1.1)
    label('台', 16.44, 1.36, white, 1.1)

    // Console, waist-high divider and the two open aisles.
    box(0, 8.12, 25.2, 1.05, '#526e7c', '#89a5b2')
    box(0, 8.12, 5.3, 2.17, '#164c50', mint, 0.12)
    label('控制台', 0, 8.12, mint, 1.21)
    label('训练区', 0, 4.48)
    label('西廊', -14.92, 4.4, muted, 1.18)
    label('东廊', 15.16, 13.81, muted, 1.18)
    label('庭院', 0, 20.46)
    label('跳台路线', 0, 30.9, muted, 1.17)
    g.setLineDash([0.28, 0.24])
    path(
      platforms.map(([x, z]) => [x, z]),
      mint,
      0.11,
    )
    g.setLineDash([])
    for (const [i, [x, z, w, d]] of platforms.entries()) {
      const checkpoint = i % 3 === 0
      box(x, z, w, d, checkpoint ? '#3d756c' : '#254e53', checkpoint ? mint : '#75afaa', 0.11)
      label(String(i + 1), x, z, white, 1.3)
    }
    circle(0, 26.45, 0.81, ink, amber, 0.14)
    circle(0, 26.45, 0.45, amber)
    circle(0, 26.45, 0.17, ink)
    label('环靶', 0, 24.18, amber, 1.18)

    // Empty margins hold the legend and scale, outside the walkable area.
    circle(-19.9, 22.3, 0.45, mint)
    label('你的位置', -15.79, 22.3, muted, 1.22)
    circle(-19.9, 25.15, 0.39, amber, '#fff0c4')
    label('训练靶机', -15.79, 25.15, muted, 1.22)
    box(-19.9, 28, 0.86, 0.86, '#3d756c', mint, 0.09)
    label('跳台记录点', -15.18, 28, muted, 1.22)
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
