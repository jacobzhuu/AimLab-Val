import * as T from 'three'
import { platforms, yard } from './layout.js'

const width = 1024,
  height = 768,
  radius = 294
const faceWidth = 3.66,
  faceHeight = (faceWidth * height) / width
const z = 26.45,
  y = 1.65
const maxMarks = 20
const cyan = '#7af3df',
  cream = '#fff0cd',
  coral = '#ff9e54'
const tau = Math.PI * 2

function label(g, text, x, y, size, color, max) {
  g.font = '700 ' + size + 'px Rajdhani, "PingFang SC", "Microsoft YaHei", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = color
  g.fillText(String(text), x, y, max)
}

function circle(g, x, y, r, fill, outline, weight = 2) {
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  if (fill) {
    g.fillStyle = fill
    g.fill()
  }
  if (outline) {
    g.strokeStyle = outline
    g.lineWidth = weight
    g.stroke()
  }
}

// Bake the enamel, engraved ticks and ten concentric scoring zones only once.
function dial() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  const panel = g.createLinearGradient(0, 0, 0, height)
  panel.addColorStop(0, '#244254')
  panel.addColorStop(1, '#0d2431')
  g.fillStyle = panel
  g.fillRect(0, 0, width, height)
  g.strokeStyle = '#80b0ae'
  g.lineWidth = 4
  g.strokeRect(7, 7, width - 14, height - 14)
  for (const x of [20, 819]) {
    for (const r of [170, 406]) {
      g.fillStyle = '#091e2b99'
      g.fillRect(x, r, 185, 193)
      g.fillStyle = '#83dbc655'
      g.fillRect(x, r, 185, 3)
    }
  }
  label(g, '庭院环靶', width / 2, 43, 47, cream, 260)
  label(g, '最近 20 次落点', 194, 704, 39, cyan, 326)
  label(g, '靠近按 F 清空', 832, 704, 39, cyan, 326)
  g.translate(width / 2, height / 2)
  for (let i = 0; i < 60; i++) {
    g.fillStyle = i % 5 ? '#507279' : cyan
    g.fillRect(-2, radius + 5, 4, i % 5 ? 7 : 14)
    g.rotate(tau / 60)
  }
  for (let ring = 10; ring >= 1; ring--) {
    const fill = ring > 6 ? '#19586a' : ring > 3 ? cream : ring === 1 ? '#ffc151' : '#f78248'
    circle(g, 0, 0, (ring * radius) / 10, fill, ring > 6 ? '#9bc8be' : '#6e513c', ring === 10 ? 5 : 2)
  }
  for (const sign of [-1, 1]) {
    for (const points of [2, 5, 8]) {
      label(g, points, (sign * radius * (10.5 - points)) / 10, 1, 25, points === 2 ? cream : '#44372c', 25)
    }
  }
  circle(g, 0, 0, 5, '#803d2c')
  return canvas
}

function mount(hall) {
  // One batched frame includes both uprights, feet, housing and corner caps.
  const frame = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 9)
  const matrix = new T.Matrix4()
  let i = 0
  function part(x, h, d, w, size, depth, color) {
    matrix.makeScale(w, size, depth).setPosition(x, h, d)
    frame.setMatrixAt(i, matrix)
    frame.setColorAt(i++, new T.Color(color))
  }
  part(0, y, z + 0.108, 3.76, 2.85, 0.208, 0x34444b)
  for (const sign of [-1, 1]) {
    part(sign * 1.43, 0.145, z + 0.096, 0.15, 0.29, 0.16, 0x34444b)
    part(sign * 1.43, 0.055, z + 0.096, 0.56, 0.11, 0.29, 0x596363)
    for (const edge of [-1, 1]) part(sign * 1.74, y + edge * 1.405, z + 0.088, 0.28, 0.057, 0.2, 0xf4ac51)
  }
  frame.receiveShadow = frame.castShadow = true
  hall.add(frame)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const face = new T.Mesh(
    new T.PlaneGeometry(faceWidth, faceHeight),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  )
  face.position.set(0, y, z)
  face.rotation.y = Math.PI
  hall.add(face)
  return { map, g: canvas.getContext('2d') }
}

export function createBoard(hall) {
  const { map, g } = mount(hall)
  const base = dial()
  const marks = []
  let total = 0,
    count = 0

  function repaint() {
    g.drawImage(base, 0, 0)
    let mx = 0,
      my = 0
    for (const p of marks) {
      mx += p.x / marks.length
      my += p.y / marks.length
    }
    let variance = 0
    for (const p of marks) {
      variance += ((p.x - mx) ** 2 + (p.y - my) ** 2) / marks.length
      const last = p === marks.at(-1)
      circle(
        g,
        p.x + width / 2,
        p.y + height / 2,
        last ? 10 : 7,
        last ? '#ff496f' : '#10192b',
        '#ffffff',
        3,
      )
    }
    // RMS separation from the group's centre, expressed as a percentage of dial radius.
    const spread = Math.round((100 * Math.sqrt(variance)) / radius)
    const mean = count ? total / count : 0
    const points = marks.at(-1)?.points || 0
    function cell(x, top, title, value, color) {
      label(g, title, x, top + 41, 40, '#a6cccd', 164)
      label(g, value, x, top + 127, 106, color, 168)
    }
    cell(112, 170, '本次', points || '—', coral)
    cell(112, 406, '总分', total, cream)
    cell(912, 170, '均分', count ? mean.toFixed(1) : '—', cyan)
    cell(912, 406, '散布', marks.length > 1 ? spread + '%' : '—', cyan)
    label(g, count + ' 次', 512, 723, 38, cream, 244)
    map.needsUpdate = true
    return { points, total, count, mean, spread }
  }

  const ray = new T.Raycaster()
  const origin = new T.Vector3(),
    contact = new T.Vector3(),
    block = new T.Vector3()
  const ndc = new T.Vector2(),
    local = new T.Matrix4()
  const blockers = platforms.map(
    ([x, pz, w, d, h]) =>
      new T.Box3(new T.Vector3(x - w / 2, 0, pz - d / 2), new T.Vector3(x + w / 2, h, pz + d / 2)),
  )
  function inYard(camera) {
    if (!hall.visible) return false
    hall.updateWorldMatrix(true, false)
    camera.updateWorldMatrix(true, false)
    local.copy(hall.matrixWorld).invert()
    origin.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(local)
    return origin.z > yard.wall && origin.z < z && Math.abs(origin.x) <= yard.half
  }
  function near(camera) {
    return inYard(camera) && Math.hypot(origin.x, origin.y - y, origin.z - z) <= 4.5
  }
  function hit(camera, dx = 0, dy = 0) {
    if (!inYard(camera)) return null
    ray.setFromCamera(ndc.set(dx, dy), camera)
    const line = ray.ray.applyMatrix4(local)
    if (line.direction.z <= 0) return null
    line.at((z - origin.z) / line.direction.z, contact)
    const px = (-contact.x * width) / faceWidth
    const py = ((y - contact.y) * height) / faceHeight
    const r = Math.hypot(px, py)
    if (r > radius) return null
    for (const box of blockers) {
      if (line.intersectBox(box, block) && block.z < z) return null
    }
    const points = Math.max(1, 10 - Math.floor((10 * r) / radius))
    marks.push({ x: px, y: py, points })
    if (marks.length > maxMarks) marks.shift()
    total += points
    count++
    return repaint()
  }
  function reset() {
    total = count = marks.length = 0
    repaint()
  }
  reset()
  return { hit, near, reset }
}
