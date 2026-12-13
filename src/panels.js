import * as T from 'three'
import { limits, second, formatTime, goals, percent } from './training.js'

const cyan = '#aae7fd'
const white = '#effcff'
const ink = '#0a2a38'
const presets = {
  fifty: '50 靶',
  century: '100 靶',
  reflex: '反应测试',
  time: '限时挑战',
  drill: '单靶追踪',
}
const twoDigits = (n) => String(Math.max(0, n)).padStart(2, '0')

// Both the screen graphics and the ray hit regions use these texture coordinates.
const buttons = [
  ['start', 0, 0, 1024, 160],
  ['practice', 0, 160, 1024, 124],
  ['slower', 0, 284, 154, 116],
  ['less', 154, 284, 134, 116],
  ['settings', 288, 284, 448, 116],
  ['more', 736, 284, 134, 116],
  ['faster', 870, 284, 154, 116],
]

function label(g, text, x, y, size, color, width, align = 'center') {
  g.fillStyle = color
  g.textAlign = align
  g.font = '400 ' + size + 'px "Rajdhani Light", "PingFang SC", "Microsoft YaHei", sans-serif'
  g.fillText(text, x, y, width)
}

function base({ g, width: w, height: h }) {
  const glass = g.createLinearGradient(0, 0, 0, h)
  glass.addColorStop(0, '#30445e')
  glass.addColorStop(0.5, '#405672')
  glass.addColorStop(1, '#20384b')
  g.fillStyle = glass
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#c9e3ff0c'
  for (let y = 0; y < h; y += 9) g.fillRect(0, y, w, 2)
  g.textBaseline = 'middle'
}

function scoreColumns(s, practice, metric) {
  const scored = ['击破', twoDigits(s.kills)]
  if (practice) return [scored, ['命中率', metric + '%']]
  if (limits[s.mode]) return [scored, ['倒计时', formatTime(metric), metric <= 5 ? '#ffd490' : cyan]]
  if (s.mode === 'reflex') return [scored, ['剩余', twoDigits(metric)]]
  return [scored, ['用时', formatTime(metric)], ['剩余', twoDigits(goals[s.mode] - s.kills)]]
}

function drawBoard(board, columns) {
  base(board)
  const { g, width } = board
  const split = columns.length === 3 ? [0, 380, 900, width] : [0, 640, width]
  columns.forEach(([title, value, color = cyan], i) => {
    const w = split[i + 1] - split[i]
    const x = split[i] + w / 2 + (columns.length === 2 ? (i ? 65 : -65) : 0)
    if (i && columns.length !== 2) {
      g.fillStyle = '#bbdeff66'
      g.fillRect(split[i] - 2, 54, 4, 212)
    }
    label(g, title, x, 61, 56, white, w - 22)
    g.shadowBlur = 14
    g.shadowColor = '#98fff34d'
    label(g, value, x, 207, 207, color, w - 36)
    g.shadowBlur = 0
  })
  g.fillStyle = '#a5f6ff85'
  g.fillRect(16, 8, width - 32, 4)
  g.fillRect(16, 312, width - 32, 4)
  board.map.needsUpdate = true
}

function drawDesk(desk, practicing, running, settings, hover) {
  base(desk)
  const { g } = desk
  const challenge = presets[settings.challenge] || presets.century
  g.lineWidth = 2
  for (const [id, x, y, w, h] of buttons) {
    const hot = hover === id
    const active = (id === 'practice' && practicing) || (id === 'start' && running)
    const color = hot ? ink : active ? '#a8fff1' : '#e1efff'
    g.fillStyle = hot ? cyan : active ? '#20355045' : '#3c56701c'
    g.fillRect(x + 3, y + 3, w - 6, h - 6)
    const cx = x + w / 2
    const cy = y + h / 2
    if (id === 'start' || id === 'practice') {
      const start = id === 'start'
      const title = start ? (running ? '退出' : '开始') : hot && practicing ? '重置练习' : '练习'
      const rowY = start ? 108 : 217
      if (start) {
        label(g, challenge, 512, 33, 38, color, 308)
        g.strokeStyle = '#b1d3f781'
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(204, 6)
        g.lineTo(264, 58)
        g.lineTo(760, 58)
        g.lineTo(820, 6)
        g.stroke()
      }
      const ix = title.length > 2 ? 300 : 371
      g.lineWidth = 3
      g.strokeStyle = color
      g.fillStyle = active ? '#96f2e557' : '#bbd9f119'
      g.fillRect(ix, rowY - 24, 48, 48)
      g.setLineDash([14, 20, 14, 0])
      g.strokeRect(ix, rowY - 24, 48, 48)
      g.setLineDash([])
      if (active) {
        g.fillStyle = color
        g.fillRect(ix + 14, rowY - 10, 20, 20)
      }
      label(g, title, ix + 77, rowY + 2, 70, color, 352, 'left')
    } else if (id === 'settings') {
      label(
        g,
        '灵敏度  ' + settings.sensitivity.toFixed(3).replace(/(\.\d\d)0$/, '$1'),
        cx,
        cy + 2,
        62,
        hot ? ink : cyan,
        w - 24,
      )
    } else {
      const plus = id === 'more' || id === 'faster'
      const size = id === 'slower' || id === 'faster' ? 74 : 44
      g.fillStyle = color
      g.fillRect(cx - size / 2, cy - 6, size, 12)
      if (plus) g.fillRect(cx - 6, cy - size / 2, 12, size)
    }
  }
  g.strokeStyle = '#98fdf4'
  g.lineWidth = 8
  g.strokeRect(4, 4, desk.width - 8, desk.height - 8)
  desk.map.needsUpdate = true
}

export function createPanels(scene, y, z, boardScale = 1) {
  function display(x, y, z, w, h, pitch, width, height) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }))
    mesh.position.set(x, y, z)
    mesh.rotation.x = pitch
    scene.add(mesh)
    return { map, mesh, g: canvas.getContext('2d'), width, height }
  }
  const board = display(0, y, z, 5.06 * boardScale, 1.28 * boardScale, 0, 1280, 324)
  const desk = display(0.046, 0.588, 8.028, 1.88, 0.736, -0.218, 1024, 400)
  let lastBoard = ''
  let lastDesk = ''
  function refresh(s, settings, phase, hover) {
    const practice = s.mode === 'free' || s.mode === 'move'
    const running = !practice && !s.finished && (phase === 'playing' || phase === 'paused')
    // During the gap after a target, the next one is already included in the remaining count.
    const metric = practice
      ? percent(s.hits, s.shots)
      : s.mode === 'reflex'
        ? s.finished
          ? 0
          : 30 - s.round + Number(!s.delay)
        : second(s)
    const scoreKey = [s.mode, s.kills, metric].join()
    if (scoreKey !== lastBoard) {
      lastBoard = scoreKey
      drawBoard(board, scoreColumns(s, practice, metric))
    }
    const deskKey = [
      practice,
      running,
      hover,
      settings.challenge,
      settings.count,
      settings.sensitivity,
    ].join()
    if (deskKey !== lastDesk) {
      lastDesk = deskKey
      drawDesk(desk, practice, running, settings, hover)
    }
  }

  const ray = new T.Raycaster()
  ray.far = 7
  function interact(camera, point) {
    camera.updateMatrixWorld()
    desk.mesh.updateWorldMatrix(true, false)
    ray.setFromCamera(point, camera)
    const uv = ray.intersectObject(desk.mesh)[0]?.uv
    if (!uv) return ''
    const u = uv.x * desk.width
    const v = (1 - uv.y) * desk.height
    return buttons.find(([, x, y, w, h]) => u >= x && u < x + w && v >= y && v < y + h)?.[0] ?? ''
  }
  return { refresh, interact }
}
