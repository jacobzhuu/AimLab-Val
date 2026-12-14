import * as T from 'three'
import { crates, dial as location, yard } from './layout.js'

const width = 1024,
  height = 768,
  radius = 294
const faceWidth = location.width,
  faceHeight = (faceWidth * height) / width
const { z, y } = location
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
  g.fillStyle = '#4d4240'
  g.fillRect(0, 0, width, height)
  g.fillStyle = '#534742'
  g.fillRect(12, 12, width - 24, height - 24)
  g.translate(width / 2, height / 2)
  circle(g, 0, 0, radius + 83, '#90796d', '#302625', 8)
  circle(g, 0, 0, radius + 32, '#927b6c', '#c87648', 12)
  for (const ring of [2, 4.6, 7.4]) circle(g, 0, 0, (radius * ring) / 10, null, '#c77f53', 12)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      g.fillStyle = '#3d3330'
      g.fillRect(418 * s - 76, 303 * t - 69, 152, 138)
      circle(g, 418 * s, 303 * t, 12, '#b4a698')
    }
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
      circle(g, p.x + width / 2, p.y + height / 2, last ? 10 : 7, last ? '#ff496f' : '#10192b', '#ffffff', 3)
    }
    // RMS separation from the group's centre, expressed as a percentage of dial radius.
    const spread = Math.round((100 * Math.sqrt(variance)) / radius)
    const mean = count ? total / count : 0
    const points = marks.at(-1)?.points || 0
    function cell(x, top, title, value, color) {
      label(g, title, x, top + 41, 40, '#a6cccd', 164)
      label(g, value, x, top + 127, 106, color, 168)
    }
    if (count) {
      cell(112, 170, '本次', points || '—', coral)
      cell(112, 406, '总分', total, cream)
      cell(912, 170, '均分', count ? mean.toFixed(1) : '—', cyan)
      cell(912, 406, '散布', marks.length > 1 ? spread + '%' : '—', cyan)
      label(g, count + ' 次', 512, 723, 38, cream, 244)
    }
    map.needsUpdate = true
    return { points, total, count, mean, spread }
  }

  const ray = new T.Raycaster()
  const origin = new T.Vector3(),
    contact = new T.Vector3(),
    block = new T.Vector3()
  const ndc = new T.Vector2(),
    local = new T.Matrix4()
  const blockers = crates
    .filter(([, pz]) => pz > yard.wall)
    .map(
      ([x, pz, w, h]) =>
        new T.Box3(
          new T.Vector3(x - w / 2, 0, pz - w * 0.42 - 0.11),
          new T.Vector3(x + w / 2, h, pz + w * 0.42 + 0.11),
        ),
    )
  function inYard(camera) {
    if (!hall.visible) return false
    hall.updateWorldMatrix(true, false)
    camera.updateWorldMatrix(true, false)
    local.copy(hall.matrixWorld).invert()
    origin.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(local)
    return origin.z > yard.quay && origin.z < z && Math.abs(origin.x) <= yard.half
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
