import * as T from 'three'
import { createBarricade } from './barricade.js'
import { crates, stairs, yard } from './layout.js'
import { createStair, createTerrace } from './terrace.js'
import { createPanels } from './panels.js'

// Static structures are batched by surface finish. Units are metres, +Y is up.
const PI = Math.PI
const sandstone = 0xb59e8b,
  limestone = 0xd2b398,
  copper = 0xb36d43,
  graphite = 0x25333b,
  trim = 0x45535b,
  ink = 0x292632,
  timber = 0x745039,
  lightWood = 0xab805c,
  umber = 0x574039
export function createArena(scene) {
  let seed = 59328
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const V = (...a) => new T.Vector3(...a)
  const batch = () => ({ positions: [], normals: [], colors: [], uvs: [], indices: [] })
  const solid = batch(),
    boards = batch()
  const ceilingTones = [0x664939, 0x62402e, 0x684131, 0x695139, 0x5d4032]
  const woodTones = new Set([
    timber,
    umber,
    lightWood,
    0xac7952,
    0x9a613b,
    0xb87954,
    0xa46646,
    0xbd8563,
    0xb47450,
    0xb67456,
    0x834c3a,
    0x847066,
    0x957556,
    0xb09a81,
    0x8d735d,
    0x82634b,
    0x694e3b,
    ...ceilingTones,
  ])
  const basis = new T.Matrix4()
  const cube = new T.BoxGeometry()
  const prism = new T.CylinderGeometry(1, 1, 1, 8)
  const rivet = new T.CylinderGeometry(1, 1, 1, 12)
  const up = V(0, 1, 0),
    p = V(),
    n = V(),
    col = new T.Color()
  const geoMat = new T.Matrix4(),
    nm = new T.Matrix3(),
    q = new T.Quaternion()
  function local(x = 0, z = 0, yaw = 0) {
    basis.makeRotationY(yaw)
    basis.setPosition(x, 0, z)
  }
  function add(geo, x, y, z, sx, sy, sz, color, rot, occlude = 0) {
    const grain = geo === cube && woodTones.has(color)
    const { positions, normals, colors, uvs, indices } = grain ? boards : solid
    if (rot?.isQuaternion) q.copy(rot)
    else q.setFromEuler(new T.Euler(...(rot || [0, 0, 0])))
    geoMat.compose(V(x, y, z), q, V(sx, sy, sz)).premultiply(basis)
    nm.getNormalMatrix(geoMat)
    const attr = geo.attributes
    col.set(color)
    // Preserve each primitive's index buffer, including its normal/UV seams.
    // Each shared corner is transformed once in both colour and depth passes.
    const base = positions.length / 3
    const count = geo.index?.count ?? attr.position.count
    for (let i = 0; i < count; i++) indices.push(base + (geo.index ? geo.index.getX(i) : i))
    for (let id = 0; id < attr.position.count; id++) {
      p.fromBufferAttribute(attr.position, id)
      const shade = 1 - occlude * Math.pow(Math.max(0, 0.5 - p.y), 2)
      if (grain) {
        // The grain follows the long axis, even on sloped braces.
        const along = sy >= sx && sy >= sz ? p.y * sy : sx >= sz ? p.x * sx : p.z * sz
        uvs.push((along + x) / 5, (p.x * sx + p.y * sy + p.z * sz - along + y * 0.4 + z) / 1.6)
      }
      p.applyMatrix4(geoMat)
      n.fromBufferAttribute(attr.normal, id).applyMatrix3(nm).normalize()
      positions.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      colors.push(col.r * shade, col.g * shade, col.b * shade)
      if (grain) continue
      if (Math.abs(n.y) > 0.55) uvs.push(p.x / 6, p.z / 6)
      else uvs.push((Math.abs(n.x) > 0.55 ? p.z : p.x) / 6, p.y / 6)
    }
  }
  const box = (x, y, z, w, h, d, c, rot, ao) => add(cube, x, y, z, w, h, d, c, rot, ao)
  const dot = (x, y, z, r, h, c) => add(prism, x, y, z, r, h, r, c)
  function beam(a, b, r, c, square = false) {
    const A = V(...a),
      B = V(...b),
      mid = A.clone().lerp(B, 0.5)
    const spin = new T.Quaternion().setFromUnitVectors(up, B.clone().sub(A).normalize())
    add(square ? cube : prism, mid.x, mid.y, mid.z, r, A.distanceTo(B), r, c, spin)
  }
  function wire(a, b, sag, r = 0.026) {
    let prev = a
    for (let i = 1; i <= 20; i++) {
      let t = i / 20,
        curr = a.map((v, j) => v + (b[j] - v) * t)
      curr[1] -= sag * 4 * t * (1 - t)
      beam(prev, curr, r, ink)
      prev = curr
    }
  }
  function texture(w, h, draw) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    draw(ctx, w, h)
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 8
    return tex
  }
  const concreteMap = texture(512, 512, (g, w, h) => {
    g.fillStyle = '#fcfcfc'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 550; i++) {
      let x = random() * w,
        y = random() * h,
        r = 8 + random() * 40
      const grad = g.createRadialGradient(x, y, 0, x, y, r)
      grad.addColorStop(0, random() > 0.5 ? '#48403105' : '#ffffff55')
      grad.addColorStop(1, '#aaaaaa00')
      g.fillStyle = grad
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 33000; i++) {
      g.fillStyle = random() > 0.05 ? '#362e270c' : '#423b351c'
      g.fillRect(random() * w, random() * h, 0.6 + random() * 1.5, 0.7 + random() * 1.2)
    }
  })
  concreteMap.wrapS = concreteMap.wrapT = T.RepeatWrapping
  const woodMap = texture(512, 256, (g, w, h) => {
    g.fillStyle = '#f6f4f1'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 540; i++) {
      const y = random() * h
      const phase = random() * 6
      const x = random() * w - 90
      g.beginPath()
      for (let j = 0; j <= 14; j++) {
        const t = x + j * 18
        const knot = Math.exp(-(((t - 240) / 34) ** 2 + ((y - 130) / 15) ** 2))
        g.lineTo(t, y + Math.sin(phase + j * 0.4) * 0.7 + Math.sign(y - 130) * knot * 10)
      }
      g.lineWidth = 0.45 + random() * 1.94
      g.strokeStyle = ['#58362331', '#7649341c', '#ffffff9e', '#7c543321'][i % 4]
      g.stroke()
    }
    for (let i = 0; i < 5; i++) {
      g.beginPath()
      g.ellipse(240, 130, 10 + i * 6, 2 + i * 1.8, 0, 0, PI * 2)
      g.strokeStyle = '#5c402b45'
      g.stroke()
    }
  })
  woodMap.wrapS = woodMap.wrapT = T.RepeatWrapping
  const plane = new T.PlaneGeometry(1, 1)
  function panel(map, x, y, z, w, h, flat = false, unlit = false, opacity = 1) {
    const material = new (unlit ? T.MeshBasicMaterial : T.MeshLambertMaterial)({
      map,
      transparent: true,
      depthWrite: false,
      opacity,
    })
    const m = new T.Mesh(plane, material)
    m.position.set(x, y, z)
    m.scale.set(w, h, 1)
    if (flat) m.rotation.x = -PI / 2
    m.applyMatrix4(basis)
    m.receiveShadow = true
    m.raycast = () => {} // A projected decal never blocks a physical surface.
    scene.add(m)
    return m
  }
  const aoMap = texture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 63)
    grad.addColorStop(0, '#11192788')
    grad.addColorStop(0.5, '#1119274d')
    grad.addColorStop(1, '#11192700')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  })
  const shadow = (x, y, z, w, d) => panel(aoMap, x, y + 0.012, z, w, d, true, true)
  const grey = 0x849490
  const metal = 0x2c4d52
  const brickColors = [0xbb8366, 0xb88466, 0xc98b6a, 0xc67b5d, 0xaf7861]
  const pick = (a) => a[Math.floor(random() * a.length)]
  const plank = () => pick([0xb87954, 0xa46646, 0xbd8563, 0xb47450, 0xb67456])

  const glow = 0xfff5ca
  function iron(a, b, r, c = metal) {
    beam(a, b, r, c, true)
  }
  function pylon(x, y, z, w, h, d, col) {
    box(x, y + h / 2, z, w, h, d, col, null, 0.32)
    box(x, y + 0.13, z, w + 0.18, 0.26, d + 0.18, graphite)
    box(x, y + h - 0.15, z, w + 0.15, 0.3, d + 0.15, copper)
  }
  function brickwork(x, y, z, num, rows) {
    for (let k = 0; k < rows; k++) {
      const count = Math.max(1, num - Math.floor(k * random() * 1.4))
      for (let j = 0; j < count; j++)
        box(
          x + (j - count * 0.5) * 0.51 + (k % 2) * 0.26,
          y + k * 0.207,
          z,
          0.497,
          0.198,
          0.035,
          pick(brickColors),
        )
    }
  }
  const glowMap = texture(96, 96, (g) => {
    const grd = g.createRadialGradient(48, 48, 1, 48, 48, 48)
    grd.addColorStop(0, '#ffe8b994')
    grd.addColorStop(0.4, '#ffcd8e49')
    grd.addColorStop(1, '#ffbc7d00')
    g.fillStyle = grd
    g.fillRect(0, 0, 96, 96)
  })
  function wallLight(x, y, z) {
    box(x, y, z, 0.33, 0.7, 0.16, graphite)
    box(x, y, z + 0.13, 0.25, 0.48, 0.18, glow)
    for (const dy of [-0.3, 0.3]) box(x, y + dy, z + 0.1, 0.47, 0.12, 0.44, metal)
    for (const dx of [-0.115, 0.115]) box(x + dx, y, z + 0.22, 0.025, 0.5, 0.026, copper)
    panel(glowMap, x, y, z + 0.29, 2.04, 2.36, false, true).material.blending = T.AdditiveBlending
  }
  function crate(x, z, w, h, y = 0, paint = timber) {
    const d = w * 0.84
    box(x, y + h * 0.5, z, w, h, d, paint, null, 0.46)
    for (const side of [-1, 1]) {
      const face = z + side * (d / 2 + 0.024)
      for (let k = 0; k < 5; k++)
        box(x + ((k - 2) * w) / 5, y + h * 0.5, face, w / 5 - 0.019, h * 0.94, 0.049, plank(), null, 0.22)
      iron(
        [x - w * 0.43, y + 0.08, face + side * 0.058],
        [x + w * 0.43, y + h - 0.08, face + side * 0.058],
        0.114,
        lightWood,
      )
      for (const b of [-1, 1]) {
        box(x + w * 0.46 * b, y + h * 0.5, face + side * 0.06, 0.12, h, 0.16, umber)
        box(x, y + h * 0.5 + (h / 2 - 0.095) * b, face + side * 0.06, w, 0.178, 0.14, timber)
        box(x + b * w * 0.45, y + h * 0.5, z, 0.141, h + 0.027, d + 0.22, trim)
      }
    }
    box(x + w * 0.26, y + h * 0.58, z + d * 0.5 + 0.07, 0.34, 0.21, 0.021, limestone)
    if (y === 0) shadow(x, 0, z, 2 * w, 1.9 * w)
  }
  const steel = 0x535261,
    brass = 0x9a6d42,
    greyWood = 0x847066
  const wall = 0xdac2aa,
    foot = 0x79604f
  // Light falloff, exposed masonry, crazing and patches in the old plaster.
  const wash = texture(1024, 896, (g, w, h) => {
    for (let j = 0; j < 3400; j++) {
      const x = random() * w,
        y = random() * h
      g.fillStyle = pick(['#875c4216', '#7846380e', '#b7876d15', '#fff5e210'])
      g.fillRect(x, y, 4 + random() * 16, random() * 3.1)
    }
    // Flaked edges, rain streaks and old hairline cracks in the render.
    for (let i = 0; i < 23; i++) {
      let x = random() * w,
        y = random() * h
      const drift = (random() - 0.5) * 24
      g.beginPath()
      g.moveTo(x, y)
      for (let j = 0; j < 5 + random() * 15; j++) {
        x += drift + (random() - 0.5) * 18
        y += random() * 12
        g.lineTo(x, y)
      }
      g.strokeStyle = '#422d263d'
      g.lineWidth = 0.4 + random() * 1.9
      g.stroke()
    }
    for (let i = 0; i < 60; i++) {
      const x = random() * w,
        y = random() * 72,
        len = random() * 260
      const drip = g.createLinearGradient(0, y, 0, y + len)
      drip.addColorStop(0, '#4d2d1c38')
      drip.addColorStop(1, '#854d2c00')
      g.fillStyle = drip
      g.fillRect(x, y, random() * 8 + 2, len)
    }
    for (let j = 0; j < 28; j++) {
      const x = random() * w,
        y = j < 25 ? random() * h * 0.29 : random() * h
      const rad = random() * 97 + 28
      for (let k = 0; k < 16; k++) {
        const dy = (k - 8) * 16
        for (let m = -7; m < 8; m++) {
          const dx = (m + (k % 2) * 0.5) * 37
          if (dx * dx + dy * dy < rad * rad * (0.3 + random())) {
            g.fillStyle = pick(['#95664d3d', '#824e3551', '#875a4a32', '#8c5a463e', '#97735029'])
            g.fillRect(x + dx, y + dy, 35, 14)
          }
        }
      }
    }
    for (const [x1, y1, x2, y2] of [
      [0, 0, 0, h * 0.58],
      [0, h, 0, h * 0.85],
      [0, 0, w * 0.2, 0],
      [w, 0, w * 0.83, 0],
    ]) {
      let gr = g.createLinearGradient(x1, y1, x2, y2)
      gr.addColorStop(0, '#201612a6')
      gr.addColorStop(0.48, '#55392938')
      gr.addColorStop(1, '#533a3600')
      g.fillStyle = gr
      g.fillRect(0, 0, w, h)
    }
    // Cooler indirect light at shoulder height, darkening towards the eaves.
    const bounce = g.createLinearGradient(0, 0, 0, h)
    bounce.addColorStop(0, '#372b2790')
    bounce.addColorStop(0.28, '#73554043')
    bounce.addColorStop(0.55, '#bc9e8330')
    bounce.addColorStop(0.91, '#ecd2bd3a')
    bounce.addColorStop(1, '#8d684b13')
    g.fillStyle = bounce
    g.fillRect(0, 0, w, h)
  })
  const windowGlass = texture(160, 512, (g, w, h) => {
    const gradient = g.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#f4f3ed')
    gradient.addColorStop(0.6, '#c7d9e4')
    gradient.addColorStop(1, '#8d9bab')
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
    for (let k = 0; k < 13; k++) {
      g.fillStyle = pick(['#b9c9d865', '#889aa82c', '#fffddd48'])
      g.fillRect(random() * w, random() * h, 50, 82)
    }
    g.globalCompositeOperation = 'destination-in'
    g.fillStyle = '#fff'
    g.beginPath()
    g.arc(w / 2, w / 2, w / 2, PI, 0)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.closePath()
    g.fill()
  })
  function casement(x, base, z, height, blocked = false, w = 1.02) {
    const top = base + height - w * 0.5
    const segments = 12
    box(x, base - 0.11, z + 0.12, w + 0.26, 0.18, 0.37, limestone)
    box(x, base + 0.02, z + 0.16, w + 0.08, 0.12, 0.22, umber)
    for (const d of [-1, 1]) {
      box(x + d * (w / 2 + 0.07), (base + top) / 2, z + 0.09, 0.17, top - base, 0.26, sandstone)
      box(x + d * w * 0.47, (base + top) / 2, z + 0.17, 0.089, top - base, 0.19, umber)
    }
    for (let i = 0; i < segments; i++) {
      const a = ((i + 0.5) * PI) / segments
      const r = w * 0.5 + 0.052
      box(
        x + r * Math.cos(a),
        top + r * Math.sin(a),
        z + 0.09,
        0.171,
        (PI * r) / segments + 0.009,
        0.24,
        pick([limestone, sandstone]),
        [0, 0, a],
      )
      box(
        x + 0.462 * w * Math.cos(a),
        top + 0.462 * w * Math.sin(a),
        z + 0.18,
        0.104,
        (PI * w * 0.49) / segments + 0.01,
        0.125,
        umber,
        [0, 0, a],
      )
    }
    panel(windowGlass, x, base + height / 2, z + 0.05, w, height, false, true, blocked ? 0.09 : 0.7)
    for (let i = -1; i <= 1; i++)
      box(x + i * w * 0.228, (base + top) / 2 + w * 0.181, z + 0.157, 0.04, height - 0.18, 0.09, 0x3c342e)
    for (let i = 0; i < 6; i++)
      box(x, base + 0.24 + (i * (height - 0.58)) / 5, z + 0.136, w, 0.044, 0.12, 0x453932)
  }
  // The two rear openings are separate paired arches. Pin the sheets to the
  // back of the room, leaving the broken slats and the arches visible.
  function boardedPair(x, left) {
    const finish = left ? 0x998471 : 0xa38b71
    for (const dx of [-0.53, 0.53]) casement(x + dx, 1.81, 0, 2.53, true, 0.91)
    for (const [index, y] of [1.93, 2.22, 2.54, 3.6, 3.94].entries()) {
      const angle = [0.055, -0.026, 0.084, -0.08, left ? 0.067 : -0.052][index]
      box(
        x + 0.062 * (index % 3 - 1),
        y,
        0.289,
        index === 4 ? 2.29 : 2.13,
        index === 4 ? 0.24 : 0.197,
        0.071,
        index % 2 ? 0x82634b : 0x8d735d,
        [0, 0, angle],
      )
    }
    const sheet = (cx, cy, z, w, h, a, color) => {
      box(cx, cy, z, w, h, 0.058, color, [0, 0, a], 0.13)
      box(cx, cy + h / 2, z, w, 0.023, 0.066, 0xc4a98b, [0, 0, a])
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const dx = i * (w / 2 - 0.108),
            dy = j * (h / 2 - 0.083)
          add(rivet, cx + dx - dy * a, cy + dy + dx * a, z + 0.032,
            0.021, 0.013, 0.021, 0x5d5146, [PI / 2, 0, 0])
        }
    }
    if (left) sheet(x + 0.14, 2.17, 0.372, 2.28, 1.49, -0.075, 0x8d7969)
    sheet(x, 3.09, 0.436, 2.52, 1.35, left ? 0.025 : -0.076, finish)
    if (left) {
      box(x - 0.96, 1.015, 0.341, 0.87, 2.01, 0.115, 0xb09a81, [-0.069, 0, -0.067], 0.35)
      box(x - 0.8, 0.23, 0.15, 2.63, 0.46, 0.24, 0x8d735d, null, 0.37)
    }
  }
  function post(x, z, h = 9.7) {
    box(x, h / 2, z, 0.98, h, 0.82, timber, null, 0.29)
    box(x, h / 2, z + 0.43, 0.92, h, 0.105, 0x957556, null, 0.28)
    box(x, 0.58, z, 1.17, 1.16, 1.19, 0x87766d, null, 0.39)
    box(x, 1.19, z, 1.2, 0.125, 1.24, 0xb29c84)
    box(x, 1.33, z, 1.06, 0.165, 1.03, greyWood)
    for (const y of [5.48, 8.9]) {
      box(x, y, z, 1.01, 0.185, 1.03, steel)
      box(x, y + 0.41, z + 0.53, 0.51, 1.12, 0.11, trim)
      for (let j = 0; j < 3; j++)
        add(rivet, x, y + j * 0.37, z + 0.59, 0.053, 0.018, 0.054, 0xa6a4a2, [PI / 2, 0, 0])
    }
    for (const d of [-1, 1]) {
      iron([x, 5.98, z], [x + d * 1.85, 8.9, z], 0.287, timber)
      iron([x, 6.16, z + 0.12], [x + d * 1.8, 8.87, z + 0.12], 0.17, brass)
    }
    shadow(x, 0, z, 3.24, 2.54)
  }
  function rail(a, b) {
    const d = V(...a).distanceTo(V(...b))
    const count = Math.ceil(d / 1.1)
    for (let i = 0; i <= count; i++) {
      const p = V(...a).lerp(V(...b), i / count)
      box(p.x, p.y + 0.49, p.z, 0.06, 0.98, 0.06, steel)
    }
    for (const y of [0.46, 0.99]) {
      iron([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], y > 0.9 ? 0.094 : 0.043, y > 0.9 ? brass : steel)
    }
  }
  // Rear wall with a loading gallery, boarded windows and surface utilities.
  const back = -6.84
  local(0, back)
  box(0, 5.8, -0.29, 37, 11.6, 0.54, wall)
  const pier = 8.34
  for (const side of [-1, 1]) {
    for (const [middle, width] of [[pier / 2, pier], [(pier + 18.4) / 2, 18.4 - pier]]) {
      const coat = panel(wash, side * middle, 4.73, 0.012, width + 0.02, 9.45, false, true)
      if (side > 0) coat.scale.x *= -1
      box(side * middle, 0.122, 0.035, width, 0.244, 0.21, foot)
    }
    // Shallow pilasters stay behind the walkable boundary. The buttress
    // under each side bay uses the existing solid footprint at ±9.9.
    post(side * pier, -0.255)
    post(side * 17.9, 0.27)
    box(side * 9.9, 0.58, 0.28, 1.17, 1.16, 1.19, 0x94847a, null, 0.39)
    box(side * 9.9, 1.19, 0.28, 1.2, 0.125, 1.24, 0xad9b83)
    box(side * 9.9, 3.94, 0.09, 1.08, 5.4, 0.81, wall, null, 0.18)
    box(side * 9.9, 7.78, 0.15, 1.15, 2.42, 0.95, timber)
  }
  post(0, -0.14)
  boardedPair(-4.27, true)
  boardedPair(4.31, false)
  casement(-13.26, 1.59, 0.01, 2.74, false, 0.87)
  casement(-12.19, 1.59, 0.01, 2.74, false, 0.87)
  casement(12.31, 2.33, 0.01, 2.13, false, 1.02)
  // A switchback stair wraps around the landing at the right of the room.
  local()
  createStair({ box, rail, iron, shadow, pylon, plank })
  for (const [x, z, w, h, second, color] of crates) {
    crate(x, z, w, h, 0, color)
    if (second) crate(x, z, 0.79 * w, second, h, greyWood)
  }
  // A diagonal patch of window light falls across the sill of the loft.
  // Clip it to the plaster so it does not float in front of the open panes.
  const loftLight = texture(768, 112, (g, _, h) => {
    g.transform(1, 0, -0.79, 1, 43, 0)
    for (const u of [99, 372, 640]) {
      const streak = g.createLinearGradient(u, 0, u + 112, 0)
      streak.addColorStop(0, '#ffe8b400')
      streak.addColorStop(0.18, '#ffe8b45c')
      streak.addColorStop(0.58, '#fff1c163')
      streak.addColorStop(0.84, '#ffe4af35')
      streak.addColorStop(1, '#ffe4af00')
      g.fillStyle = streak
      g.fillRect(u, 0, 112, h)
    }
  })
  local(stairs.end - 0.098, (stairs.split + stairs.balcony) / 2, -PI / 2)
  panel(loftLight, 0, stairs.height + 0.46, 0, stairs.balcony - stairs.split - 0.14, 1.03, false, true)
  local()
  // Stored props sit on crates, against the wall or under the gallery
  // supports. Both approaches to the stairs must stay clear.
  function packageBox(x, y, z, w, h, d, color) {
    const seal = 0xd4ac77
    box(x, y + h / 2, z, w, h, d, color, null, 0.25)
    box(x, y + h + 0.002, z, w * 0.13, 0.009, d + 0.008, seal)
    box(x, y + h * 0.84, z + d / 2 + 0.005, w * 0.13, h * 0.33, 0.011, seal)
    box(x - w * 0.28, y + h * 0.44, z + d / 2 + 0.006, w * 0.23, h * 0.22, 0.012, 0xd1b58d)
  }
  packageBox(16.21, 2.29, -5.04, 0.75, 0.5, 0.97, 0xab7b58)
  packageBox(17.07, 1.31, -5.05, 0.45, 0.44, 0.78, 0x996647)
  packageBox(15.64, 0, -5.1, 0.44, 0.89, 0.85, 0xb4845d)
  packageBox(15.21, 0, -1.82, 0.71, 0.58, 0.7, 0xb18059)
  packageBox(15.22, 0.58, -1.83, 0.57, 0.44, 0.59, 0xc29068)
  packageBox(17.97, 0, -2.56, 0.49, 1.06, 1.39, 0x9f7455)
  packageBox(17.98, 1.06, -2.68, 0.41, 0.77, 0.73, 0xbf9266)
  box(-16.4, 1.92, -5.44, 1.87, 0.13, 1.32, trim)
  for (const dx of [-0.86, 0.86]) {
    for (const dz of [-0.62, 0.62]) dot(-16.4 + dx, 2.19, -5.44 + dz, 0.029, 0.52, metal)
    beam([-16.4 + dx, 2.44, -6.06], [-16.4 + dx, 2.44, -4.82], 0.036, metal)
  }
  box(-16.4, 2.09, -5.44, 1.65, 0.2, 1.22, 0x968478, null, 0.19)
  // A folded trestle is propped against the stack on the left.
  const tilted = [-0.05, 0, -0.44]
  box(-16.48, 0.98, -4.5, 0.89, 1.7, 0.1, 0x74645f, tilted)
  for (const s of [-1, 1]) {
    box(-16.48 + s * 0.412, 0.98 - s * 0.193, -4.43, 0.084, 1.72, 0.1, 0x433937, tilted)
    box(-16.48 + s * 0.327, 0.98 + s * 0.697, -4.428, 0.89, 0.09, 0.1, 0x897462, tilted)
  }
  shadow(-16.48, 0, -4.47, 1.98, 0.6)
  local(0, back)
  box(-12.18, 0.91, 0.82, 1.93, 1.77, 0.15, 0x816c5c, [-0.17, 0.03, -0.11])
  box(-12.18, 0.91, 0.91, 1.8, 1.66, 0.13, 0xab917b, [-0.17, 0.03, -0.11])
  for (let i = 0; i < 3; i++) {
    box(-7.51 + i * 0.24, 1.13, 0.17 + i * 0.019, 0.228, 1.96 + random() * 0.68, 0.12, 0x8d735d, [
      0,
      0,
      -0.13 + i * 0.024,
    ])
  }
  // Recessed utility cabinet and conduit on the far wall.
  local(-1.57, back)
  box(7.63, 7.28, 0.24, 4.12, 3.36, 0.4, 0x5c5650, null, 0.23)
  box(7.61, 6.33, 0.52, 4.05, 1.41, 0.23, 0x706866)
  for (let i = 0; i < 3; i++) {
    box(7.78, 6.87 + 0.41 * i, 0.43, 2.29 - i * 0.36, 0.327, 0.68, 0x635d5d)
    box(7.78, 6.93 + 0.41 * i, 0.777, 2.19 - i * 0.36, 0.212, 0.07, 0x837e7a)
    box(7.68, 5.8 + i * 0.31, 0.66, 3.86, 0.021, 0.06, steel)
    const x = 8.67 + i * 0.052
    beam([x, 7.48, 0.83], [x, 5.44, 0.7], 0.017, ink)
    beam([x, 5.44, 0.7], [x + 0.02, 4.73, 0.231], 0.024, ink)
    beam([x + 0.02, 4.73, 0.231], [x, 0.494 + i * 0.063, 0.231], 0.024, ink)
    beam([x, 0.494 + i * 0.063, 0.231], [12.15, 0.494 + i * 0.063, 0.231], 0.024, ink)
  }
  local(-1.28, back - 0.37)
  box(8.99, 2.25, 0.49, 0.53, 1.11, 0.26, trim)
  for (let i = 0; i < 4; i++) box(8.99, 1.79 + i * 0.09, 0.63, 0.43, 0.041, 0.048, ink)
  box(8.99, 2.49, 0.64, 0.48, 0.47, 0.08, 0xcedeeb)
  box(9, 2.52, 0.699, 0.42, 0.19, 0.05, trim, [0, 0, -0.63])
  for (let j = 0; j < 3; j++) box(9.05 + j * 0.48, 0.55, 0.64, 0.08, 0.21, 0.11, brass)
  local(0, back)
  box(0, 9.03, 0.45, 36.33, 0.82, 0.82, umber)
  box(0, 8.65, 0.52, 36.3, 0.074, 0.88, 0x4b3028)
  for (const x of [-pier, pier]) {
    for (const d of [-1, 1]) iron([x, 7.05, 0.73], [x + 1.49 * d, 8.69, 0.73], 0.34, 0x754124)
    box(x, 8.27, 0.62, 0.94, 0.62, 0.82, 0x825533)
  }
  // Recessed returns with tall windows.
  for (const side of [-1, 1]) {
    local(18.22 * side, 5.57, (-PI / 2) * side)
    box(0, 5.45, -0.23, 26.4, 10.9, 0.46, sandstone)
    for (let j = -1; j <= 1; j++) {
      const x = j * 8.48
      panel(wash, x, 4.61, 0.024, 8.52, 9.22, false, true)
      if (side === 1 && j <= 0) {
        // Recessed, shaded storage below the loft. The open gallery looks
        // through its mullions into this darker bay instead of bright sky.
        box(x, 2.1, 0.044, 8.46, 4.15, 0.069, 0x56493f, null, 0.42)
        box(x, 6.14, 0.042, 8.46, 3.92, 0.083, 0x6a5c4e, null, 0.41)
        for (const y of [1.14, 2.27, 3.41, 4.28, 6.22])
          box(x, y, 0.099, 8.47, 0.084, 0.111, 0x362d28)
        for (const u of [-3.83, -0.92, 2.13]) {
          box(x + u, 2.1, 0.13, 0.14, 4.1, 0.16, 0x493a34)
          box(x + u, 2.27, 0.218, 0.21, 0.39, 0.042, trim)
        }
      } else if (side === -1 && j === 1) {
        // A folded stack of metal trestles at the left of the target row.
        box(x, 1.73, 0.081, 7.97, 3.45, 0.13, 0x6c594b, null, 0.22)
        for (const dx of [-3.9, -0.16, 3.9])
          box(x + dx, 1.85, 0.2, 0.14, 3.79, 0.136, 0x483a33)
        for (let row = 0; row < 4; row++) {
          box(x, 0.94 + row * 0.57, 0.17, 7.79, 0.107, 0.22, 0x968777)
          box(x, 0.85 + row * 0.57, 0.17, 7.79, 0.075, 0.2, 0x332e2b)
        }
      } else if (j === 0 && side === -1) {
        // Rusted utility lines break up the central brick pier.
        brickwork(x, 1.09, 0.018, 8, 5)
        for (let k = 0; k < 4; k++) {
          const y = 4.32 + k * 0.44
          beam([x - 4.06, y, 0.37], [x + 3 - k * 0.32, y, 0.37], 0.113, k % 2 ? brass : metal)
          beam([x + 3 - k * 0.32, y, 0.37], [x + 3 - k * 0.32, 8.98, 0.37], 0.111, metal)
        }
        for (const dx of [-2.69, 1.46]) box(x + dx, 5, 0.46, 0.16, 1.93, 0.22, trim)
      } else {
        for (const k of [-1, 0, 1])
          casement(x + k * 1.41, 2.45, 0.047, 4.74, false, 1.17)
      }
      post(x - 4.24, 0.4)
      wallLight(x - 4.24, 3.38, 0.91)
      box(x, 0.46, 0.06, 8.49, 0.92, 0.14, foot)
    }
    box(0, 9.02, 0.38, 26, 0.54, 0.82, timber)
  }
  local(0, 18, PI)
  const exitWidth = 2 * yard.mouth
  for (const side of [-1, 1]) {
    box((side * (18.5 + yard.mouth)) / 2, 5.34, -0.31, 18.5 - yard.mouth, 10.68, 0.6, wall)
    box(side * (yard.mouth + 0.07), 2.27, 0.17, 0.23, 4.54, 0.85, steel)
    for (let k = 0; k < 6; k++)
      box(side * (yard.mouth + 0.07), 0.34 + k * 0.34, 0.6, 0.22, 0.16, 0.04, 0xf7bd5e, [0, 0, side * 0.27])
  }
  box(0, 7.67, -0.31, exitWidth, 6.02, 0.6, wall)
  box(0, 4.78, 0.27, 6.95, 0.53, 0.78, steel)
  const sign = texture(1024, 128, (g) => {
    g.fillStyle = '#293f43'
    g.fillRect(0, 0, 1024, 128)
    g.font = 'bold 73px "Barlow Condensed",sans-serif'
    g.fillStyle = '#efc988'
    g.textAlign = 'center'
    g.fillText('T E R R A C E    /    0 3', 512, 91)
    g.fillStyle = '#e8efe4'
    g.fillRect(33, 54, 120, 14)
    g.fillRect(871, 54, 120, 14)
  })
  panel(sign, 0, 4.81, 0.68, 4.03, 0.5, false, true)
  for (const x of [-15, -5, 5, 15]) {
    const middle = Math.abs(x) < 10
    panel(wash, middle ? Math.sign(x) * 6.64 : x, 4.89, 0.018, middle ? 6.32 : 10, 9.7, false, true)
    if (x === -5 || x === 15) post(x - 5, 0.39)
    casement(x, 3.84, 0.03, 3.59, false, 1.4)
    casement(x + Math.sign(x) * 1.64, 3.84, 0.03, 3.59, false, 1.4)
  }
  for (const x of [-4.65, 4.65]) wallLight(x, 3.4, 0.48)
  // Separate the overhead mesh from the shadow atlas for indirect daylight.
  local()
  const shellMaterials = [concreteMap, woodMap].map(
    (map) => new T.MeshLambertMaterial({ vertexColors: true, map }),
  )
  function flush(casts) {
    // Each batch has a single material so field.js can share the buffers
    // for broad-phase visibility tests without copying any of the triangles.
    const chunks = [solid, boards].map((data, i) => {
      const geo = new T.BufferGeometry()
      geo.setIndex(data.indices)
      data.indices.length = 0
      for (const [name, attr, size] of [
        ['position', 'positions', 3],
        ['normal', 'normals', 3],
        ['color', 'colors', 3],
        ['uv', 'uvs', 2],
      ]) {
        geo.setAttribute(name, new T.Float32BufferAttribute(data[attr], size))
        data[attr].length = 0
      }
      const mesh = new T.Mesh(geo, shellMaterials[i])
      mesh.castShadow = casts
      mesh.receiveShadow = true
      return mesh
    })
    chunks[0].add(chunks[1])
    scene.add(chunks[0])
    return chunks[0]
  }
  createTerrace({ box, dot, add, plank, pick, random, shadow, panel, texture })
  const wallMesh = flush(true)
  // Heavy horizontal roof timbers, orange battens, bolted steel tie trusses.
  box(0, 10.48, 5.6, 37.1, 0.36, 26, 0x392f2c)
  for (let j = 0; j < 39; j++) {
    box(
      0,
      10.23,
      17.75 - j * 0.65,
      36.89,
      0.17,
      0.62,
      pick(ceilingTones),
      null,
      0.33,
    )
  }
  for (const x of [-17.75, -9.9, 0, 9.9, 17.75]) {
    box(x, 9.59, 5.51, 0.91, 1.14, 25.11, timber)
    box(x, 9, 5.51, 0.84, 0.09, 25.11, 0xbe8250)
    for (let j = 0; j < 5; j++) {
      box(x, 9.41, -5.72 + j * 5.21, 0.98, 0.91, 0.21, steel)
    }
  }
  for (const z of [-6.17, -1.47, 3.23, 7.93, 12.63, 17.33]) {
    box(0, 9.72, z, 36.3, 0.78, 0.76, 0x9a613b)
    for (const x of [-9.9, 0, 9.9]) {
      box(x, 8.86, z, 0.73, 0.96, 0.76, 0x935a39)
      for (const s of [-1, 1]) {
        iron([x + s * 0.14, 8.35, z], [x + s * 2.95, 9.45, z], 0.32, timber)
        iron([x + s * 0.23, 8.46, z + 0.21], [x + s * 2.89, 9.46, z + 0.21], 0.109, brass)
      }
      box(x, 8.48, z, 0.97, 0.19, 0.86, steel)
    }
  }
  for (const x of [-13.93, -5.17, 5.17, 13.93]) {
    for (const y of [8.23, 9.69]) box(x, y, 5.4, 0.224, 0.17, 24.28, 0x615b59)
    for (let j = 0; j < 9; j++) {
      const z = -6.36 + j * 2.71
      iron([x, 8.24, z], [x, 9.65, z + 2.71], 0.14, 0x716c68)
      iron([x, 9.65, z], [x, 8.24, z + 2.71], 0.14, 0x888177)
    }
  }
  for (const z of [-2.36, 1.67, 5.94, 10.56]) {
    for (const x of [-5.16, 5.16]) {
      for (const y of [8.24, 9.42]) box(x, y, z, 10.3, 0.191, 0.23, 0x827976)
      if (z < 0) {
        const s = Math.sign(x)
        iron([s * 2.78, 8.24, z], [s * 5.66, 9.42, z], 0.14, 0x9f9892)
        iron([s * 5.66, 8.24, z], [s * 2.78, 9.42, z], 0.14, 0x9f9892)
        iron([s * 5.66, 8.24, z], [s * 6.49, 9.59, z], 0.304, 0x998e84)
        continue
      }
      for (let k = 0; k < 3; k++) {
        const dx = x - 5.1 + k * 3.42
        iron([dx, 8.29, z], [dx + 3.42, 9.39, z], 0.157, 0x9f9892)
        iron([dx, 9.39, z], [dx + 3.42, 8.29, z], 0.171, 0x948883)
      }
    }
  }
  for (const x of [-10.64, 10.64]) {
    box(x, 7.69, 5.46, 0.37, 0.24, 24.56, greyWood)
    box(x, 7.53, 5.46, 0.55, 0.13, 24.56, trim)
    for (const z of [-5, -1, 3, 7, 11, 15]) {
      box(x, 8.27, z, 0.26, 1.21, 0.26, steel)
      box(x, 7.42, z, 0.78, 0.1, 0.48, greyWood)
    }
    wire([x, 7.55, -5], [x, 7.55, 4], 0.42)
  }
  wire([-16.4, 8.93, -5.4], [-10, 8.44, -4.74], 1.35)
  wire([8.2, 7.74, -6], [15.1, 8.41, -4.52], 0.8)
  for (const x of [-15.85, 15.85]) {
    for (const z of [x > 0 ? 6.65 : 2.25, 10.81]) {
      dot(x, 7.62, z, 0.035, 2.94, ink)
      add(new T.CylinderGeometry(0.23, 0.61, 0.34, 12), x, 6.11, z, 1, 1, 1, metal)
      dot(x, 5.943, z, 0.51, 0.054, glow)
    }
  }
  for (const x of [-pier, 0, pier]) {
    box(x, 7.93, 0.2, 0.97, 1.02, 13.2, 0x694e3b, null, 0.35)
    box(x, 7.423, 0.2, 0.95, 0.054, 13.18, 0x694e3b, null, 0.39)
    for (let j = 0; j < 6; j++) {
      const z = -6 + j * 2.25
      box(x, 7.87, z, 1.01, 0.81, 0.135, 0x623a24)
      for (const side of [-1, 1]) {
        box(x + 0.49 * side, 8.02, z, 0.091, 1.21, 0.41, 0x403431)
        add(rivet, x + 0.55 * side, 7.66, z, 0.119, 0.086, 0.119, 0x7d6c56, [0, 0, PI / 2])
      }
    }
  }
  // Steel chords sit against the darker timber spandrel behind the board.
  for (const side of [-1, 1]) {
    iron([side * 2.32, 7.18, -5.93], [side * 3.32, 9.46, -5.93], 0.127, 0x827b72)
    iron([side * 2.87, 8.49, -5.98], [-side * 2.34, 7.21, -5.98], 0.188, 0x756f69)
    box(side * 2.32, 7.18, -5.93, 0.25, 0.23, 0.28, steel)
    for (const z of [-5.34, -2.44, 1.32, 4.82, 8.67]) {
      box(side * pier, 7.44, z, 0.42, 0.127, 0.47, 0x4b4139)
      box(side * pier, 7.36, z, 0.286, 0.36, 0.097, 0x705745)
      box(side * pier, 7.3, z, 0.31, 0.35, 0.24, 0x66594f)
    }
    box(side * pier, 7.07, 1.73, 0.194, 0.154, 15.49, 0x8d827b)
    box(side * pier, 6.953, 1.73, 0.23, 0.075, 15.49, 0x4b433f)
    box(side * pier, 6.915, 1.73, 0.25, 0.029, 15.49, 0xb3a69c)
  }
  const roof = flush(false)
  // Faded practice lines and cracks in the poured concrete.
  box(0, -0.21, 5.6, 36.7, 0.39, 25.45, greyWood)
  for (let j = 0; j < 6; j++)
    for (let i = -5; i <= 5; i++) {
      const x = i * 3.5,
        z = -5.55 + j * 2.58
      box(x, -0.051, z, 3.495, 0.102, 2.575, pick([0xb09e90, 0xb49f8d, 0xb19e90, 0xb6a190]))
    }
  // A branching hairline fracture shared across the concrete floor.
  const cracks = texture(512, 512, (g) => {
    function fissure(x, y, dx, dy, length, weight) {
      const points = [[x, y]]
      for (let i = 0; i < length; i++) {
        x += dx + (random() - 0.5) * 22
        y += dy + (random() - 0.5) * 15
        if (i && i % 5 === 0 && weight > 1) fissure(x, y, random() < 0.5 ? -14 : 14, 9, 5, 0.74)
        points.push([x, y])
      }
      for (const [offset, stroke] of [[1.2, '#fff9da5b'], [0, '#4c3b349a']]) {
        g.beginPath()
        for (const [u, v] of points) g.lineTo(u + offset, v)
        g.strokeStyle = stroke
        g.lineWidth = weight
        g.stroke()
      }
    }
    fissure(234, 11, 1, 19.6, 25, 1.72)
  })
  for (const [x, z, w, d, rotation] of [
    [6.27, 0.11, 3.36, 5.1, 0.52], [7.92, 1.32, 1.89, 2.72, -0.97],
    [2.25, -2.51, 2.68, 1.34, 0.59], [-6.84, 3.23, 1.94, 3.71, -0.16],
    [-12.06, 0.97, 1.81, 2.78, 0.96], [12.41, 5.43, 2.07, 3.82, -0.78],
  ]) panel(cracks, x, 0.008, z, w, d, true).rotateZ(rotation)
  // Copper guide channels. Keep a dark recess even in direct light. The
  // diffuser is unlit so it reads at both ends of the lane and in shadow.
  const amber = texture(256, 8, (g, w, h) => {
    const band = g.createLinearGradient(0, 0, w, 0)
    for (const [t, color] of [
      [0, '#f07c2900'],
      [0.23, '#f07c2914'],
      [0.38, '#f07c2969'],
      [0.44, '#ff9529db'],
      [0.464, '#ffd98c'],
      [0.5, '#fff3ba'],
      [0.536, '#ffd98c'],
      [0.56, '#ff9529db'],
      [0.62, '#f07c2969'],
      [0.77, '#f07c2914'],
      [1, '#f07c2900'],
    ])
      band.addColorStop(t, color)
    g.fillStyle = band
    g.fillRect(0, 0, w, h)
  })
  // In the supplied range footage all three grooves converge at the desk.
  // Rotate each complete channel, including the light card, as one unit.
  const farZ = back + 0.47,
    nearZ = 7.52
  for (const side of [-1, 0, 1]) {
    const farX = side * (pier - 0.24)
    const nearX = side * 0.29
    const span = Math.hypot(farX - nearX, nearZ - farZ)
    local((farX + nearX) / 2, (nearZ + farZ) / 2, Math.atan2(nearX - farX, nearZ - farZ))
    box(0, 0.005, 0, 0.21, 0.014, span, 0x442d25)
    for (const edge of [-1, 1]) {
      box(edge * 0.103, 0.012, 0, 0.017, 0.009, span, 0x80583e)
      box(edge * 0.117, 0.006, 0, 0.011, 0.006, span, 0xcdac86)
    }
    panel(amber, 0, 0.022, 0, 0.486, span, true, true, 0.87).renderOrder = 2
  }
  local()
  // Dark tiled apron, with a cool pool of light from the control terminal.
  for (let j = 0; j < 9; j++)
    for (let i = -12; i <= 12; i++) {
      const x = 1.59 * i,
        z = 8.12 + j * 1.21
      box(x, -0.038, z, 1.582, 0.091, 1.204, Math.abs(i) < 2 ? 0x707780 : 0x685f60)
    }
  // A patch of small, pale ceramic tiles runs out from beneath the panel.
  for (let j = 0; j < 11; j++) {
    for (let i = -5; i < 5; i++) {
      const finish = [0x828c90, 0x879194, 0x828e92, 0x849094][(i * 5 + j * 7 + 32) % 4]
      box((i + 0.5) * 0.45, 0.009, 7.83 + j * 0.45, 0.441, 0.009, 0.441, finish)
    }
  }
  const spill = texture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#9eefff8c')
    grad.addColorStop(0.4, '#9ecee659')
    grad.addColorStop(1, '#7ebeff00')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  })
  panel(spill, 0, 0.019, 8.7, 6.2, 6.4, true, true)
  for (const s of [-1, 1]) {
    box(s * 2.28, 0.018, 12.91, 0.061, 0.023, 10.51, 0x413c43)
    box(s * 2.32, 0.021, 12.91, 0.019, 0.026, 10.51, 0x928981)
    box(s * 7.11, 0.442, 7.81, 10.88, 0.538, 0.36, 0x251d22, null, 0.65)
    box(s * 7.11, 0.718, 7.81, 10.88, 0.061, 0.41, 0x231f22)
    for (let i = 0; i < 4; i++) {
      const x = s * (1.78 + 3.54 * i)
      box(x, 0.35, 7.81, 0.29, 0.7, 0.42, 0x473938)
      box(x, 0.73, 7.81, 0.35, 0.088, 0.53, 0x352827)
      if (i < 3) box(x + s * 1.66, 0.144, 7.89, 3.47, 0.032, 0.22, 0xffbc78)
    }
    panel(amber, s * 7.06, 0.143, 8.011, 0.32, 10.66, false, true).rotateZ(PI / 2)
    shadow(s * 4.16, 0, 8.65, 9, 2.99)
  }
  // Broad baked ambient occlusion, grit and filtered daylight keep the
  // apron legible at low graphics quality, even with real-time shadows off.
  const patina = texture(1024, 768, (g, w, h) => {
    for (const [x0, y0, x1, y1] of [
      [0, 0, w * 0.13, 0],
      [w, 0, w * 0.87, 0],
      [0, 0, 0, h * 0.18],
      [0, h, 0, h * 0.86],
    ]) {
      const edge = g.createLinearGradient(x0, y0, x1, y1)
      edge.addColorStop(0, '#211d29bc')
      edge.addColorStop(0.26, '#2d243254')
      edge.addColorStop(1, '#37293200')
      g.fillStyle = edge
      g.fillRect(0, 0, w, h)
    }
    // Project pools of warm light and the shaded gallery onto the same
    // floor texture as the grit. No extra transparent planes at grazing angles.
    function pool(x, z, width, depth, color) {
      g.save()
      g.translate((x / 36.35 + 0.5) * w, ((z - 5.58) / 24.77 + 0.5) * h)
      g.scale(w * width / 36.35, h * depth / 24.77)
      const source = g.createRadialGradient(0, 0, 0, 0, 0, 1)
      source.addColorStop(0, color)
      source.addColorStop(1, color.slice(0, 7) + '00')
      g.fillStyle = source
      g.fillRect(-1, -1, 2, 2)
      g.restore()
    }
    pool(-1.48, -1.05, 9.51, 7.26, '#5b524ab3')
    pool(16.84, 0.6, 6.55, 8.02, '#332827ba')
    pool(-16.15, -1.76, 5.92, 5.66, '#46342880')
    for (const side of [-1, 1]) {
      pool(side * 4.17, 6.21, 5.32, 3.65, '#ffdfa985')
      pool(side * 4.17, 6.86, 3.8, 1.99, '#fff1dbaa')
      pool(side * 4.17, -5.98, 2.44, 1.09, '#ffdda64f')
    }
    // Daylight from the tall western windows.
    g.save()
    g.transform(1, -0.14, 0.28, 1, -77, 39)
    for (const y of [96, 348, 605]) {
      const sun = g.createLinearGradient(0, 0, 386, 0)
      sun.addColorStop(0, '#ffe4b400')
      sun.addColorStop(0.33, '#ffe5b52e')
      sun.addColorStop(0.94, '#ffdeab19')
      sun.addColorStop(1, '#ffda9c00')
      g.fillStyle = sun
      for (let j = 0; j < 3; j++) for (let k = 0; k < 5; k++) g.fillRect(k * 78, y + j * 39, 72, 33)
    }
    g.restore()
    for (let j = 0; j < 7800; j++) {
      g.fillStyle = j % 4 ? '#38272129' : '#fff6dc31'
      g.fillRect(random() * w, random() * h, 0.3 + random() * 2.4, random() * 2.2)
    }
  })
  panel(patina, 0, 0.016, 5.58, 36.35, 24.77, true, true)
  // Mount the display against the far wall, outside the aerial path.
  // Project its face from the original desk viewpoint so the readout
  // keeps the same location and apparent size during ground practice.
  const face = -6.30
  const scale = (10.34 - face) / (10.34 - (-1.02 + 0.243))
  const offset = 1.66 * (1 - scale)
  basis.makeScale(scale, scale, 1)
  basis.setPosition(0, offset, face - (-1.02 + 0.243))
  const Y = 4.61,
    Z = -1.02,
    supportTop = (8.48 - offset) / scale,
    supportBase = Y + 0.7
  box(0, Y, Z, 5.42, 1.49, 0.32, 0x363139)
  box(0, Y, Z + 0.18, 5.29, 1.39, 0.09, 0x647078)
  for (const s of [-1, 1]) {
    box(2.6 * s, Y, Z + 0.17, 0.18, 1.12, 0.21, 0x3b4049)
    box(2.604 * s, Y, Z + 0.291, 0.054, 0.78, 0.055, 0xb5fff6)
    for (const d of [-1, 1]) {
      box(s * 2.512, Y + 0.63 * d, Z + 0.214, 0.301, 0.155, 0.197, 0x4b4a4b)
      box(s * 2.329, Y + 0.704 * d, Z + 0.18, 0.23, 0.074, 0.157, 0x897770)
    }
    box(s * 0.132, (supportTop + supportBase) / 2, Z, 0.146, supportTop - supportBase, 0.24, 0x78512f)
    box(s * 0.132, supportBase, Z, 0.238, 0.246, 0.28, steel)
    box(s * 0.132, supportTop, Z, 0.28, 0.19, 0.33, grey)
  }
  wire([-0.13, supportTop, Z], [0.19, supportBase, Z - 0.14], 0.08, 0.023)
  const strip = texture(96, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0)
    for (const [pos, c] of [
      [0, '#84d9ff00'],
      [0.36, '#b6f0ff38'],
      [0.46, '#dbffffec'],
      [0.54, '#eaffffec'],
      [0.64, '#bcf4ff2a'],
      [1, '#97e1ff00'],
    ])
      grad.addColorStop(pos, c)
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    g.globalCompositeOperation = 'destination-in'
    const v = g.createLinearGradient(0, 0, 0, h)
    v.addColorStop(0, '#fff0')
    v.addColorStop(0.14, '#fff')
    v.addColorStop(0.86, '#fff')
    v.addColorStop(1, '#fff0')
    g.fillStyle = v
    g.fillRect(0, 0, w, h)
  })
  for (const s of [-1, 1])
    panel(strip, s * 2.593, Y, Z + 0.34, 0.57, 1.14, false, true).material.blending = T.AdditiveBlending
  local()
  // Small service boxes. Each hinge, clasp, lid and handgrip is batched
  // with the apron. The covers leave the interactive glass unobstructed.
  function serviceBox(x, z, base, w, h, d, yaw, paint, open = false) {
    local(x, z, yaw)
    const edge = 0x728174
    const dark = 0x263033
    const y = base + 0.021
    const rim = y + h
    const lid = open ? -0.76 : 0
    box(0, y + h * 0.5, 0, w, h, d, paint, null, 0.32)
    box(0, rim - 0.003, 0, w - 0.02, 0.014, d - 0.021, dark)
    for (const s of [-1, 1]) {
      box(s * (w / 2 - 0.03), y + h * 0.49, 0, 0.024, h, d + 0.01, edge)
      box(s * w * 0.29, y + h * 0.75, d / 2 + 0.013, 0.034, 0.079, 0.017, dark)
      box(s * w * 0.29, y + h * 0.84, d / 2 + 0.024, 0.029, 0.035, 0.009, 0xa9a291)
    }
    const coverY = rim + 0.024 - (Math.sin(lid) * d) / 2
    const coverZ = ((Math.cos(lid) - 1) * d) / 2
    box(0, coverY, coverZ, w + 0.014, 0.031, d + 0.015, edge, [lid, 0, 0])
    if (!open) {
      box(0, coverY + 0.016, 0, w * 0.86, 0.009, d * 0.81, paint)
      for (const s of [-1, 1]) box(s * w * 0.204, coverY + 0.034, 0, 0.017, 0.032, 0.019, dark)
      box(0, coverY + 0.053, 0, w * 0.44, 0.016, 0.024, dark)
    }
    if (!base) shadow(0, 0.012, 0, 1.75 * w, 1.8 * d)
  }
  serviceBox(-1.19, 8.24, 0, 0.31, 0.31, 0.27, -0.03, 0x54635d, true)
  serviceBox(-1.57, 8.5, 0, 0.34, 0.197, 0.25, 0.4, 0x586954)
  serviceBox(-1.27, 8.6, 0, 0.32, 0.201, 0.24, -0.31, 0x617355, true)
  serviceBox(-1.11, 8.94, 0, 0.29, 0.171, 0.26, -0.13, 0x61735b)
  serviceBox(-1.91, 8.48, 0, 0.28, 0.22, 0.37, 0.24, 0x3b5143)
  serviceBox(1.257, 8.3, 0, 0.438, 0.406, 0.395, -0.055, 0x8a998f)
  local(1.257, 8.3, -0.055)
  for (let i = 0; i < 5; i++) box(0, 0.11 + i * 0.031, 0.203, 0.196, 0.012, 0.017, 0x434d50)
  box(0, 0.334, 0.205, 0.145, 0.038, 0.021, 0xd6d4bb)
  local(0.046, -0.52)
  // Sloped control table. The display is also raycast in play.
  box(0, 0.39, 8.071, 2.97, 0.785, 0.48, 0x22272e)
  box(0, 0.855, 8.09, 2.99, 0.14, 0.48, 0x323037)
  box(0, 0.954, 8.09, 3.05, 0.06, 0.52, 0x5c544d)
  box(0, 0.977, 8.306, 2.96, 0.016, 0.051, 0x7d7770)
  for (const x of [-1.24, -0.68, 0.31, 1.11]) {
    box(x, 0.984, 8.068, 0.012, 0.004, 0.39, 0x353337)
    dot(x + 0.035, 0.987, 8.203, 0.018, 0.003, 0x232429)
  }
  box(0, 0.575, 8.418, 2.04, 0.84, 0.163, 0x182734, [-0.218, 0, 0])
  box(0, 0.58, 8.5, 1.96, 0.794, 0.067, 0x708a91, [-0.218, 0, 0])
  for (const s of [-1, 1]) {
    panel(strip, s * 1.51, 0.61, 8.635, 0.38, 0.897, false, true, 0.77).material.blending = T.AdditiveBlending
    // Sloping cheeks and inset louvers only occupy the blank sides of the
    // housing, clear of both the interactive glass and the front worktop.
    box(s * 1.571, 0.408, 8.27, 0.124, 0.78, 0.644, 0x1d2531)
    box(s * 1.571, 0.81, 8.211, 0.124, 0.411, 0.601, 0x202a3a, [0.174, 0, 0])
    box(s * 1.576, 1.039, 8.244, 0.113, 0.04, 0.61, 0x354153, [0.174, 0, 0])
    box(s * 1.27, 0.462, 8.321, 0.44, 0.89, 0.31, 0x242933)
    for (const y of [0.764, 0.836])
      box(s * 1.212, y, 8.481, 0.38, 0.047, 0.02, 0x43494f)
    box(s * 1.25, 0.34, 8.51, 0.39, 0.55, 0.11, trim)
    box(s * 1.29, 0.662, 8.52, 0.36, 0.069, 0.17, 0x829292)
    box(s * 1.5, 0.537, 8.31, 0.167, 1.07, 0.4, 0x1c2229)
    box(s * 1.51, 0.61, 8.552, 0.089, 0.787, 0.076, 0xe6fafd)
    box(s * 1.51, 1.059, 8.337, 0.239, 0.121, 0.51, graphite)
    box(s * 1.4, 0.128, 8.513, 0.45, 0.25, 0.34, 0x181e24)
    for (let i = 0; i < 3; i++)
      box(s * (1.15 + i * 0.09), 0.51, 8.586, 0.049, 0.018, 0.021, i < 2 ? 0x96eae3 : 0xff916d)
  }
  local()
  const stage = flush(true)
  const bags = createBarricade(scene)
  bags.position.set(-0.245, 0, -0.234)
  bags.scale.y = 0.903
  // Contact fall-off at the bases of the desk and cases.
  shadow(0, 0.01, 7.99, 5.08, 1.68)
  for (const side of [-1, 1]) {
    shadow(4.81 * side - 0.24, 0.018, 8.77, 8.11, 1.93)
    shadow(3.1 * side - 0.28, 0.019, 8.91, 2.4, 1.16)
  }
  // Batch repeated, non-interactive decals. Keep the terrace separate for
  // culling, and leave the layered light shafts and displays independently
  // depth-sorted. All rotations/scales are final at this point.
  const repeated = new Map()
  for (const node of scene.children) {
    if (node.geometry !== plane) continue
    const { map, opacity } = node.material
    if (map !== aoMap && map !== cracks && map !== windowGlass && map !== glowMap) continue
    const key = [map.id, opacity, node.position.z > yard.wall].join()
    if (!repeated.has(key)) repeated.set(key, [])
    repeated.get(key).push(node)
  }
  for (const group of repeated.values()) {
    if (group.length < 2) continue
    const decals = new T.InstancedMesh(plane, group[0].material, group.length)
    decals.receiveShadow = true
    decals.raycast = group[0].raycast
    group.forEach((node, i) => {
      node.updateMatrix()
      decals.setMatrixAt(i, node.matrix)
      scene.remove(node)
    })
    scene.add(decals)
  }
  const screens = createPanels(scene, Y * scale + offset, face, scale)
  return { worldMesh: stage, walls: [wallMesh, roof, stage, bags], ...screens }
}
