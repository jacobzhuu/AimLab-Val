import * as T from 'three'

// All static structures share one shaded mesh. Units are metres, +Y is up.
const PI = Math.PI,
  tau = PI * 2
const white = 0xece8dc,
  pale = 0xd7d5ca,
  concrete = 0xb1b5b3,
  cement = 0x969fa2,
  dark = 0x273a48,
  slate = 0x465c69,
  trim = 0x657986,
  ink = 0x1c2c37,
  amber = 0xffb314,
  gold = 0xffcb31,
  ochre = 0xd88919,
  blue = 0x36667b

export function createArena(scene) {
  let seed = 59328
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const V = (...a) => new T.Vector3(...a)
  const positions = [],
    normals = [],
    colors = [],
    uvs = []
  const basis = new T.Matrix4()
  const cube = new T.BoxGeometry()
  const prism = new T.CylinderGeometry(1, 1, 1, 8)
  const pine = new T.ConeGeometry(1, 1, 8)
  const rock = new T.DodecahedronGeometry(1, 0)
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
    if (rot?.isQuaternion) q.copy(rot)
    else q.setFromEuler(new T.Euler(...(rot || [0, 0, 0])))
    geoMat.compose(V(x, y, z), q, V(sx, sy, sz)).premultiply(basis)
    nm.getNormalMatrix(geoMat)
    const attr = geo.attributes
    col.set(color)
    for (let i = 0; i < (geo.index?.count || attr.position.count); i++) {
      const id = geo.index ? geo.index.getX(i) : i
      p.fromBufferAttribute(attr.position, id)
      const shade = 1 - occlude * Math.pow(Math.max(0, 0.5 - p.y), 2)
      p.applyMatrix4(geoMat)
      n.fromBufferAttribute(attr.normal, id).applyMatrix3(nm).normalize()
      positions.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      colors.push(col.r * shade, col.g * shade, col.b * shade)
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
      grad.addColorStop(0, random() > 0.5 ? '#48403107' : '#ffffff55')
      grad.addColorStop(1, '#aaaaaa00')
      g.fillStyle = grad
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 33000; i++) {
      g.fillStyle = random() > 0.05 ? '#362e2714' : '#423b3526'
      g.fillRect(random() * w, random() * h, 0.6 + random() * 1.5, 0.7 + random() * 1.2)
    }
  })
  concreteMap.wrapS = concreteMap.wrapT = T.RepeatWrapping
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
  function mark(s, color = '#f4eee0', italic = false) {
    const w = s.length > 3 ? 1024 : 512
    return texture(w, 256, (g) => {
      g.fillStyle = color
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = (italic ? 'italic ' : '') + '1000 245px "Barlow Condensed",Impact,sans-serif'
      const k = (w - 12) / g.measureText(s).width
      g.scale(k, 1)
      g.fillText(s, (w * 0.5) / k, 115)
    })
  }
  const logo = texture(512, 300, (g) => {
    g.fillStyle = '#fffbed'
    const shape = new Path2D(
      'M0 276L212 9L267 79L110 276ZM147 276L289 100L435 276H328L288 226L248 276ZM349 121L395 62L510 209H422Z',
    )
    g.fill(shape)
  })
  const label = mark('SUMMIT')
  const sign = mark('07', '#283f4d')
  const caution = texture(512, 64, (g) => {
    g.fillStyle = '#253847'
    g.fillRect(0, 0, 512, 64)
    g.fillStyle = '#fab920'
    for (let i = -1; i < 8; i++) {
      const x = i * 66
      g.beginPath()
      g.moveTo(x, 64)
      g.lineTo(x + 34, 0)
      g.lineTo(x + 68, 0)
      g.lineTo(x + 34, 64)
      g.fill()
    }
  })
  const glass = texture(512, 256, (g) => {
    let grad = g.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, '#152c3a')
    grad.addColorStop(0.54, '#477889')
    grad.addColorStop(1, '#84b6c4')
    g.fillStyle = grad
    g.fillRect(0, 0, 512, 256)
    g.fillStyle = '#caebed24'
    g.fill(new Path2D('M-50 256L150 0H300L100 256ZM120 256L320 0H353L153 256Z'))
    g.fillStyle = '#1023394a'
    g.fill(new Path2D('M0 159L60 130L82 138L161 90L194 108L270 54L394 141L440 104L512 148V256H0Z'))
  })
  const slats = texture(256, 256, (g) => {
    g.fillStyle = '#20323e'
    g.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 256; y += 16) {
      g.fillStyle = '#415462'
      g.fillRect(0, y, 256, 9)
      g.fillStyle = '#60707a'
      g.fillRect(0, y, 256, 2)
    }
  })
  function railing(x, y, z, width, paint = gold) {
    box(x, y + 0.12, z, width, 0.24, 0.09, slate)
    for (let i = 0; i <= Math.ceil(width / 1.65); i++) {
      const dx = x - width * 0.5 + (i * width) / Math.ceil(width / 1.65)
      box(dx, y + 0.57, z, 0.082, 1.12, 0.082, paint)
      box(dx, y + 0.22, z, 0.12, 0.38, 0.12, dark)
    }
    box(x, y + 1.13, z, width + 0.08, 0.082, 0.09, paint)
    box(x, y + 0.64, z, width, 0.049, 0.06, paint)
  }
  function mast(x, y, z, height) {
    dot(x, y + height * 0.5, z, 0.083, height, dark)
    dot(x, y + 0.17, z, 0.24, 0.34, trim)
    for (let i = 0; i < 3; i++) {
      box(x, y + height * 0.76 - i * 0.29, z, 0.98 - i * 0.15, 0.05, 0.06, slate)
    }
    dot(x, y + height, z, 0.09, 0.19, 0xff542f)
  }
  function crate(x, y, z, w, h, d, paint = slate) {
    box(x, y + h * 0.5, z, w - 0.05, h - 0.06, d - 0.05, paint, null, 0.34)
    const a = z + d / 2
    box(x, y + h * 0.5, a, w * 0.84, h * 0.67, 0.025, dark)
    box(x, y + h * 0.5, a + 0.016, w * 0.72, h * 0.56, 0.016, paint)
    for (const k of [-1, 1]) {
      box(x + k * w * 0.42, y + h * 0.5, z, 0.12, h, d + 0.06, trim)
      box(x + k * w * 0.42, y + h * 0.78, a + 0.04, 0.122, 0.22, 0.03, amber)
    }
    box(x, y + h - 0.055, z, w, 0.09, d, trim)
    box(x, y + 0.04, z, w, 0.08, d, ink)
    box(x + w * 0.18, y + h * 0.67, a + 0.03, w * 0.18, 0.1, 0.01, pale)
    if (y === 0) shadow(x, 0, z, w * 1.95, d * 2.35)
  }
  function shutter(x, z, w, h) {
    box(x, h * 0.5, z, w + 0.48, h + 0.19, 0.28, dark)
    box(x, h * 0.49, z + 0.158, w, h * 0.99, 0.04, ink)
    panel(slats, x, h * 0.49, z + 0.185, w * 0.96, h * 0.96)
    for (const k of [-1, 1]) {
      box(x + k * (w / 2 + 0.075), h * 0.5, z + 0.25, 0.24, h, 0.29, trim)
      box(x + k * (w / 2 + 0.075), h * 0.29, z + 0.256, 0.245, h * 0.55, 0.3, amber)
      box(x + k * (w / 2 + 0.075), h * 0.11, z + 0.26, 0.251, h * 0.19, 0.31, dark)
    }
    box(x, h + 0.06, z + 0.31, w + 0.85, 0.27, 0.78, slate)
    box(x, h - 0.09, z + 0.56, w * 0.54, 0.075, 0.05, 0xfff9cd)
    panel(caution, x, 0.2, z + 0.198, w * 0.98, 0.22)
  }
  function flood(x, y, z, angle = 0) {
    dot(x, y + 1.36, z, 0.09, 2.72, dark)
    dot(x, y + 0.26, z, 0.16, 0.52, trim)
    box(x, y + 2.7, z, 1.96, 0.83, 0.28, dark, [0, angle, 0])
    for (let i = 0; i < 4; i++) {
      box(x - 0.735 + 0.49 * i, y + 2.7, z + 0.16, 0.41, 0.66, 0.055, 0xfff6db)
    }
  }
  function windowRow(x, y, z, width, height, count) {
    box(x, y, z, width + 0.26, height + 0.28, 0.24, ink)
    for (let i = 0; i < count; i++) {
      const w = width / count
      panel(glass, x - width / 2 + (i + 0.5) * w, y, z + 0.13, w - 0.09, height)
    }
    box(x, y - height / 2 - 0.12, z + 0.06, width + 0.51, 0.14, 0.46, trim)
    box(x, y + height / 2 + 0.11, z + 0.2, width + 0.55, 0.14, 0.74, dark)
  }

  // Concrete slabs, cut joints and recessed equipment tracks.
  box(0, -0.26, -4, 38, 0.44, 57, slate)
  for (let i = -4; i <= 4; i++)
    for (let j = -7; j <= 4; j++) {
      const x = i * 4,
        z = 2 + j * 4
      box(
        x,
        -0.08,
        z,
        3.986,
        0.16,
        3.984,
        [0xbdbbb4, 0xb6b6b2, 0xb7b6b0, 0xbdbbb3, 0xb7b7b1][Math.floor(random() * 5)],
      )
    }
  for (const s of [-1, 1]) {
    const x = s * 12.1
    box(x, 0.008, -5, 0.46, 0.02, 49, dark)
    for (let i = -27; i < 19; i += 0.26) box(x, 0.023, i, 0.39, 0.018, 0.095, trim)
    for (const j of [-1, 1]) box(x + j * 0.28, 0.019, -5, 0.053, 0.038, 49, concrete)
    for (let j = -6; j <= 4; j++) {
      box(s * 11.5, 0.007, 4 * j + 1.99, 0.095, 0.012, 3.74, amber)
      box(s * 10.87, 0.006, 4 * j + 1.99, 0.96, 0.01, 0.066, white)
    }
    for (let i = -1; i <= 5; i++) {
      const z = 8 - i * 5
      box(0, 0.003, z, 22.85, 0.006, 0.046, white)
      for (let j = 0; j < 10; j++) box(s * (j + 1), 0.006, z, 0.04, 0.011, j % 5 === 4 ? 0.36 : 0.16, white)
      if (i > 0) panel(mark(5 * i + ' M'), s * 9.4, 0.009, z + 0.61, 1.55, 0.98, true)
    }
    for (const i of [3, 7]) {
      box(s * i, 0.006, -8, 0.052, 0.009, 31.5, white)
      for (let j = 0; j < 6; j++) box(s * i, 0.013, 6 - j * 5, 0.105, 0.01, 0.86, amber)
    }
  }
  // Start deck has worn charcoal plates, a yellow leading edge and inset lane lamps.
  for (let j = 0; j < 3; j++)
    for (let i = -3; i <= 3; i++) {
      const x = i * 3.75,
        z = 10.4 + j * 4.22
      box(x, 0.012, z, 3.724, 0.024, 4.193, j === 0 ? 0x737f81 : slate)
      box(x, 0.03, z, 3.6, 0.014, 4.07, j === 0 ? 0x818c8e : trim)
      for (const k of [-1, 1]) {
        for (const l of [-1, 1]) dot(x + k * 1.64, 0.04, z + 1.86 * l, 0.037, 0.009, dark)
        box(x + 1.42 * k, 0.042, z, 0.046, 0.008, 4.06, concrete)
      }
    }
  box(0, 0.042, 8.31, 25, 0.08, 0.36, dark)
  box(0, 0.083, 8.31, 25, 0.012, 0.21, amber)
  for (let i = -3; i <= 3; i++) {
    box(i * 3.75, 0.08, 8.31, 0.82, 0.056, 0.33, ink)
    box(i * 3.75, 0.112, 8.31, 0.53, 0.016, 0.085, 0xb3fcfb)
    for (let j = 0; j < 3; j++)
      for (const d of [-1, 1]) {
        box(i * 3.75 + d * 0.245, 0.05, 9.05 + 0.37 * j, 0.585, 0.014, 0.12, j === 0 ? gold : pale, [
          0,
          -d * 0.53,
          0,
        ])
      }
  }
  // Rear stop wall and mechanical bays.
  local(0, -27)
  box(0, 2.55, -0.6, 36, 5.1, 1.1, concrete, null, 0.46)
  for (let i = -4; i <= 4; i++) {
    const x = i * 3.9
    box(x, 2.72, 0.02, 3.84, 4.54, 0.2, pale, null, 0.38)
    box(x, 0.85, 0.19, 3.84, 1.7, 0.2, slate, null, 0.52)
    box(x, 1.73, 0.2, 3.84, 0.15, 0.21, amber)
    box(x, 4.08, 0.15, 3.84, 0.052, 0.04, cement)
    box(x - 1.9, 2.65, 0.22, 0.14, 4.95, 0.38, trim)
    shadow(x, 0, 0.3, 7, 3.5)
  }
  box(0, 5.1, 0.06, 36, 0.31, 1.87, dark)
  box(0, 5.3, 0.16, 36, 0.14, 1.9, trim)
  box(0, 4.76, 0.4, 36, 0.32, 0.71, slate)
  for (let i = -3; i <= 3; i++) box(4 * i, 4.63, 0.85, 2.9, 0.066, 0.084, 0xfffbe1)
  shutter(-11.7, 0.34, 3.95, 3.95)
  shutter(11.7, 0.34, 3.95, 3.95)
  box(0, 3.51, 0.44, 6.5, 4.76, 0.45, dark)
  box(0, 3.72, 0.69, 6.09, 3.56, 0.11, blue)
  box(0, 5.84, 0.73, 6.72, 0.21, 0.59, amber)
  panel(logo, 0, 3.7, 0.77, 3.48, 2)
  for (const s of [-1, 1]) {
    railing(s * 10.55, 5.36, 0.37, 12.5)
    flood(s * 9.17, 5.34, 0)
    for (let j = 0; j < 3; j++)
      for (const k of [-1, 1]) {
        box(s * (4.38 + j * 0.82), 3.08 + k * 0.4, 0.26, 0.34, 1.07, 0.12, ochre, [0, 0, s * k * 0.65])
      }
    crate(s * 13.3, 0, 2.58, 2.1, 1.8, 2.2)
    crate(s * 14.36, 1.8, 2.58, 1.65, 1.3, 1.95, blue)
    crate(s * 8.9, 0, 1.56, 1.92, 1.35, 1.55)
  }
  // Two terraces with open steel service galleries.
  for (const side of [-1, 1]) {
    local(side * 16, -4, (-side * PI) / 2)
    box(0, 2.6, -1, 48, 5.2, 2, concrete, null, 0.48)
    for (let i = -5; i <= 5; i++) {
      const x = i * 4.24
      box(x, 3.65, 0.02, 4.18, 3, 0.29, i % 4 === 0 ? amber : white, null, 0.3)
      box(x, 1.2, 0.2, 4.2, 2.4, 0.22, slate, null, 0.52)
      box(x, 2.28, 0.31, 4.2, 0.21, 0.15, ochre)
      box(x - 2.09, 2.61, 0.38, 0.26, 5.22, 0.67, dark)
      box(x - 2.09, 1, 0.42, 0.54, 2, 0.88, trim)
      box(x - 2.09, 1.34, 0.42, 0.552, 0.43, 0.9, amber)
      shadow(x, 0, 0.5, 8, 4.7)
      if (i % 2 === 0) {
        panel(slats, x, 3.76, 0.186, 2.72, 1.02)
        box(x, 4.31, 0.34, 3.05, 0.14, 0.72, trim)
      }
    }
    box(0, 5.2, 0.24, 47.7, 0.46, 1.95, dark)
    box(0, 5.32, 1.23, 47.7, 0.15, 0.1, trim)
    box(0, 5.45, 0.24, 47.7, 0.1, 1.99, concrete)
    railing(0, 5.49, 1, 46)
    for (let i = -4; i < 6; i++) {
      const x = i * 4.24
      beam([x - 2.08, 4, 0.39], [x - 2.08, 5, 1.13], 0.14, dark, true)
      if (i % 2 === 1) box(x, 4.91, 1, 2.81, 0.06, 0.095, 0xffffef)
    }
    for (const z of [-17, 15]) {
      crate(z, 0, 2, 2.53, 2.1, 2.6, 0x53656a)
      crate(z + 2.52, 0, 2, 2.16, 1.7, 2.5, 0xc28436)
      crate(z, 2.1, 1.98, 2.19, 1.62, 2.23, 0x497889)
    }
  }
  // West relay tower with a large number painted on its front.
  local(-16.9, -7.7)
  box(0, 6.75, -3.5, 7.7, 13.5, 7, white, null, 0.28)
  box(2.75, 8.5, -3.46, 2.27, 10.09, 7.14, amber)
  box(0, 2.44, 0, 7.87, 4.88, 0.68, slate, null, 0.48)
  shutter(0.48, 0.41, 4.8, 4.12)
  box(0, 5.01, 0.21, 8.42, 0.36, 1.32, dark)
  box(0, 5.29, 0.28, 8.53, 0.18, 1.41, trim)
  box(-3.68, 9.46, -3.36, 0.51, 8.15, 7.28, dark)
  box(-3.02, 9.46, -3.36, 0.12, 8.15, 7.12, trim)
  panel(sign, -0.48, 9.42, 0.06, 3.91, 4.22)
  panel(mark('SECTOR', '#465866'), -0.49, 7.78, 0.062, 3.31, 0.76)
  for (let i = 0; i < 4; i++) box(2.03 + i * 0.431, 6, 0.13, 0.22, 0.8, 0.12, ochre, [0, 0, -0.47])
  box(0, 13.45, -3.45, 8.39, 0.39, 7.9, dark)
  box(0, 13.7, -3.44, 8.6, 0.15, 7.95, trim)
  railing(0, 13.77, -0.02, 7.85)
  box(-0.54, 14.45, -3, 4.56, 1.78, 4.29, slate)
  panel(slats, -0.48, 14.5, -0.84, 3.08, 1.22)
  mast(-0.35, 15.28, -2.11, 4.72)
  mast(2.07, 13.74, -0.56, 2.3)
  flood(-2.58, 13.77, -0.39)
  crate(2.19, 0, 1.8, 2.22, 1.95, 2.24, blue)
  crate(-0.03, 0, 1.75, 1.78, 1.34, 2.02)
  local(-13.04, -11.2, PI / 2)
  box(0, 9.2, 0.05, 6.64, 5.07, 0.24, ochre)
  windowRow(0, 10, 0.19, 5.92, 1.88, 4)
  box(0, 6.3, 0.37, 7.19, 0.44, 1.73, dark)
  railing(0, 6.52, 1.16, 6.97)
  railing(0, 13.77, -0.13, 7.02)
  for (let i = 0; i < 3; i++) box(-2.6 + i * 2.6, 5.32, 0.49, 0.28, 1.8, 0.26, trim, [0.54, 0, 0])
  // East timing room, glazed gallery and projecting sun visor.
  local(17.22, -9.32)
  box(0, 5.18, -5.05, 8.51, 10.36, 10.1, pale, null, 0.45)
  box(0, 2.56, 0.15, 8.67, 5.12, 0.5, 0xc7c8c3, null, 0.35)
  box(0, 3.9, 0.41, 8.72, 2.58, 0.12, amber)
  shutter(-1.15, 0.54, 4.58, 3.65)
  box(0, 5.4, -4.96, 9.98, 0.74, 11.47, dark)
  box(0, 5.63, -4.96, 10.02, 0.21, 11.5, amber)
  windowRow(-0.19, 7.45, 0.1, 7.79, 2.45, 4)
  box(0, 9.6, -4.8, 9.7, 1.24, 11.71, white)
  box(0, 9.06, -4.81, 9.83, 0.24, 11.94, slate)
  box(0, 10.23, -4.8, 9.97, 0.28, 12.1, trim)
  railing(0, 10.38, 0.54, 9.45)
  box(-0.5, 11.17, -4.83, 6.47, 1.86, 4.68, trim)
  panel(slats, -0.5, 11.14, -2.47, 5.83, 1.13)
  mast(-1.78, 11.98, -4, 4.38)
  mast(-0.51, 11.98, -3.71, 2.35)
  flood(-3.36, 10.4, -0.39)
  crate(-3.69, 0, 1.74, 1.94, 1.91, 2.36)
  local(12.96, -14.43, -PI / 2)
  windowRow(0, 7.45, 0.057, 9.56, 2.47, 6)
  box(0, 4.03, 0.1, 10.1, 2.03, 0.2, amber)
  box(0, 2.31, 0.23, 10.3, 1.53, 0.36, trim)
  railing(0, 10.38, 0, 10.7)
  box(1.9, 6.88, 0.69, 2.58, 6.7, 0.16, blue)
  panel(logo, 1.91, 8.49, 0.79, 2.05, 1.2)
  panel(label, 1.9, 7.49, 0.79, 2, 0.83)
  for (let j = 0; j < 3; j++) box(1.03 + 0.48 * j, 4.29, 0.79, 0.23, 1.11, 0.035, amber, [0, 0, -0.52])
  // Cable runs, scenery behind the firing position, lights along the canopy.
  local()
  wire([-14, 15.77, -8.23], [-22, 9.7, 9], 2.18, 0.041)
  wire([-14, 15.28, -8.23], [-22, 9.1, 9], 2.84)
  wire([-14, 15.25, -9.3], [-11, 8.65, -28], 2.71)
  wire([-14, 15.4, -9.3], [-11, 8.65, -28], 2.2)
  wire([17, 14.29, -13.4], [14, 9.2, 8], 2.74, 0.036)
  wire([17, 14.29, -13.4], [14, 9.2, 8], 3.6)
  for (const i of [-1, 1]) {
    mast(i * 11, 5.36, -27.51, 3.44)
    box(i * 15.2, 4.42, 8.5, 4.81, 8.84, 6, slate)
    box(i * 15.2, 6.02, 8.46, 5.21, 2.64, 6.43, ochre)
    box(i * 12.57, 6.02, 8.5, 0.17, 1.73, 5.61, ink)
    for (let z = 6; z < 12; z += 1.48) box(i * 12.43, 6.02, z, 0.19, 1.6, 1.32, blue)
    box(i * 11.93, 2.62, 6.25, 1.01, 5.24, 1.15, slate)
    box(i * 11.93, 1.39, 6.25, 1.08, 1.57, 1.2, amber)
    for (let j = -1; j <= 1; j++) {
      const x = 16.7 * i,
        z = -23 + j * 3.83
      dot(x, 6.75, z, 0.2, 4.02, trim)
      box(x, 8.04, z, 0.46, 0.21, 0.41, amber)
    }
  }
  local(0, 18.5, PI)
  box(0, 4.52, -0.91, 36, 9.04, 1.81, pale, null, 0.42)
  box(0, 1.91, 0.07, 36, 3.82, 0.21, slate)
  shutter(0, 0.34, 5.2, 4.33)
  windowRow(-8, 6.35, 0.2, 8.6, 2.5, 5)
  windowRow(8, 6.35, 0.2, 8.6, 2.5, 5)
  box(0, 8.68, 1.83, 32, 0.54, 5.32, dark)
  for (let j = -3; j <= 3; j++) {
    box(j * 4, 8.32, 1.28, 2.53, 0.11, 0.09, 0xfff4ce)
    box(j * 4, 8.63, 4.51, 3.74, 0.25, 0.1, amber)
  }
  panel(logo, 0, 6.54, 0.04, 3.64, 2.06)
  // Nearby rocks and conifers frame, but never obscure, the mountains.
  local()
  function tree(x, y, z, h) {
    dot(x, y + 0.36 * h, z, h * 0.022, h * 0.72, 0x4f4236)
    for (let k = 0; k < 5; k++) {
      let rad = h * (0.195 - 0.024 * k)
      add(
        pine,
        x,
        y + h * (0.29 + 0.136 * k),
        z,
        rad,
        0.374 * h,
        rad,
        [0x1c4948, 0x205651, 0x296558, 0x397660, 0x56896b][k],
        [0.05, random(), 0.025],
        0.16,
      )
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 30; i++) {
      let x = (19 + random() * 9) * side,
        z = -35 + random() * 54,
        y = 1 + random() * 5
      add(rock, x, 2.1, z, 3 + random() * 3, y, 3 + random() * 3, [0x778891, 0x848883, 0x606f75][i % 3], [
        0.2,
        random(),
        0.4,
      ])
      tree(x, y * 0.78 + 1, z, 5 + random() * 8)
    }
    for (let i = 0; i < 20; i++)
      tree(side * (7.5 + i * 0.79 + random()), 1 + random() * 1.75, -30 - random() * 7, 4 + random() * 6)
    for (let i = 0; i < 10; i++) tree(side * (i * 2 + random()), 2, 21 + random() * 7, 6 + random() * 8)
  }
  const g = new T.BufferGeometry()
  for (const [name, arr, size] of [
    ['position', positions, 3],
    ['normal', normals, 3],
    ['color', colors, 3],
    ['uv', uvs, 2],
  ]) {
    g.setAttribute(name, new T.Float32BufferAttribute(arr, size))
  }
  const batch = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: concreteMap }))
  batch.receiveShadow = batch.castShadow = true
  scene.add(batch)
  // High louvres behind the player cast diagonal shadows across the entry deck.
  const beams = new T.Group()
  const shadeMat = new T.MeshBasicMaterial({ color: 0x263c49 })
  for (let i = 0; i < 4; i++) {
    const beam = new T.Mesh(cube, shadeMat)
    beam.scale.set(7 - 0.55 * i, 0.35, i === 0 ? 1.2 : 0.45)
    beam.position.set(-9, 8.84, 10 - i * 1.4)
    beam.rotation.y = -0.38
    beam.castShadow = true
    beams.add(beam)
  }
  for (const x of [-11.4, -7.2]) {
    const support = new T.Mesh(cube, shadeMat)
    support.scale.set(0.32, 0.48, 9)
    support.position.set(x, 9.12, 8)
    support.castShadow = true
    beams.add(support)
  }
  for (const z of [5.52, 10.9]) {
    const support = new T.Mesh(cube, shadeMat)
    support.scale.set(6.02, 0.46, 0.44)
    support.position.set(-9.76, 9.12, z)
    support.castShadow = true
    beams.add(support)
  }
  scene.add(beams)

  // Wind vanes, attached to the tall edge poles.
  const flags = []
  for (const side of [-1, 1]) {
    const x = side * 11,
      y = 8.55,
      z = -27.5
    const geom = new T.PlaneGeometry(2.51, 0.78, 15, 2)
    geom.translate(1.255, 0, 0)
    const flag = new T.Mesh(geom, new T.MeshLambertMaterial({ color: 0xff9f14, side: T.DoubleSide }))
    flag.position.set(x, y, z)
    flags.push(flag)
    scene.add(flag)
  }
  return {
    worldMesh: batch,
    update(t) {
      for (const f of flags) {
        const pos = f.geometry.attributes.position
        for (let j = 0; j < pos.count; j++) {
          const x = pos.getX(j)
          pos.setZ(j, 0.11 * x * Math.sin(3 * x - 3 * t + f.position.x))
        }
        pos.needsUpdate = true
      }
    },
  }
}
