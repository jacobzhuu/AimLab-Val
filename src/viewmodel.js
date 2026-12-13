import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The FLUX prop uses millimetre-sized local coordinates. +Z points toward the viewer.
const bone = 0xf5f3e9,
  frost = 0xc0ced8,
  steel = 0x52637a
const shadow = 0x0d1421,
  blue = 0x253451,
  navy = 0x18253b,
  ink = 0x080e15
const hot = 0xff6d1f,
  sun = 0xffae25,
  light = 0x86faff,
  cold = 0x07bbda
const { PI, sin, cos } = Math

// Join the static panels and fittings in each animated assembly into one draw.
function buildPart(parent, material, build) {
  const parts = []
  function piece(geo, color, x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0) {
    if (geo.index) geo = geo.toNonIndexed()
    geo.deleteAttribute('uv')
    geo.rotateX(ax).rotateY(ay).rotateZ(az).translate(x, y, z)
    const tint = new THREE.Color(color),
      colors = []
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      // A soft occlusion gradient under the side panels and inside the grip.
      const ao = material.isMeshPhongMaterial
        ? THREE.MathUtils.clamp(0.87 + pos.getY(i) * 0.002 + Math.abs(pos.getX(i)) * 0.0006, 0.63, 1.08)
        : 1
      colors.push(tint.r * ao, tint.g * ao, tint.b * ao)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    parts.push(geo)
  }
  const box = (c, x, y, z, w, h, d, r = 0, ...rot) =>
    piece(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), c, x, y, z, ...rot)
  const disc = (c, x, y, z, r, len, sides = 12, lateral = false) =>
    piece(
      new THREE.CylinderGeometry(r, r, len, sides),
      c,
      x,
      y,
      z,
      lateral ? 0 : PI / 2,
      0,
      lateral ? PI / 2 : 0,
    )
  // A chamfered panel, described by its side silhouette as [z, y] pairs.
  function panel(c, x, thickness, points, bevel = 0) {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelSegments: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
    piece(geo.translate(0, 0, -thickness / 2), c, x, 0, 0, 0, -PI / 2)
  }
  function stud(x, y, z, r = 5) {
    disc(ink, x, y, z, r, 2, 10, true)
    disc(steel, x - 1, y, z, r * 0.67, 1.6, 8, true)
    disc(shadow, x - 2, y, z, r * 0.38, 1, 6, true)
  }
  build({ piece, box, disc, panel, stud })
  const mesh = new THREE.Mesh(mergeGeometries(parts), material)
  parent.add(mesh)
  return mesh
}

function insignia(parent) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#16243c'
  ctx.save()
  ctx.transform(1, 0, -0.22, 1, 55, 0)
  ctx.beginPath()
  ctx.moveTo(0, 36)
  ctx.lineTo(246, 36)
  ctx.lineTo(62, 220)
  ctx.lineTo(62, 158)
  ctx.lineTo(119, 99)
  ctx.lineTo(0, 99)
  ctx.fill()
  ctx.fillStyle = '#ff7811'
  ctx.fillRect(0, 120, 44, 100)
  ctx.font = '900 190px Arial, sans-serif'
  ctx.fillStyle = '#16243c'
  ctx.fillText('FLUX', 281, 164, 705)
  ctx.font = 'bold 42px monospace'
  ctx.fillText('P U L S E   /   0 2', 284, 224)
  ctx.restore()
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(198, 52),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  )
  decal.position.set(-90.4, 13, -39)
  decal.rotation.y = -PI / 2
  parent.add(decal)
}

function makeShell(body, paint, glow) {
  buildPart(body, paint, ({ box, disc, panel, stud }) => {
    // Dark floating emitter with an exposed, illuminated core.
    disc(shadow, 0, 0, -632, 50, 208)
    disc(steel, 0, 0, -696, 54, 48)
    disc(navy, 0, 0, -708, 55, 30)
    disc(shadow, 0, 0, -724, 50, 15)
    disc(hot, 0, 0, -651, 57, 23)
    disc(shadow, 0, 0, -611, 60, 52)
    disc(blue, 0, 0, -408, 49, 322)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      box(navy, -51 * sin(a), 51 * cos(a), -701, 23, 13, 49, 3, 0, 0, a)
    }
    panel(
      shadow,
      0,
      108,
      [
        [-563, 27],
        [-515, 70],
        [-275, 70],
        [-242, 30],
        [-242, -42],
        [-528, -42],
      ],
      8,
    )
    panel(
      sun,
      0,
      113,
      [
        [-582, 41],
        [-518, 76],
        [-403, 77],
        [-432, 58],
        [-553, 35],
      ],
      4,
    )
    panel(
      bone,
      0,
      124,
      [
        [-538, 28],
        [-477, 61],
        [-293, 61],
        [-305, 32],
        [-457, 24],
        [-487, 14],
        [-537, 14],
      ],
      4,
    )
    panel(
      blue,
      0,
      97,
      [
        [-535, -38],
        [-301, -38],
        [-284, -67],
        [-526, -67],
      ],
      7,
    )
    panel(
      shadow,
      0,
      96,
      [
        [-483, -64],
        [-282, -64],
        [-277, -104],
        [-463, -104],
      ],
      5,
    )
    disc(navy, 0, 0, -269, 72, 62)
    disc(steel, 0, 0, -252, 74, 13)
    for (const s of [-1, 1]) {
      box(ink, s * 57, -2, -416, 13, 35, 242, 5)
      for (let i = 0; i < 3; i++) box(navy, s * 67, 34, -498 + i * 22, 4, 19, 9, 1, 0.48)
    }

    // Central chassis, gasket, pale outer casing, and trailing fairing.
    panel(
      navy,
      0,
      129,
      [
        [-272, 34],
        [-184, 78],
        [208, 78],
        [292, 4],
        [288, -95],
        [-210, -95],
        [-272, -51],
      ],
      9,
    )
    panel(
      blue,
      0,
      130,
      [
        [-199, -85],
        [210, -85],
        [278, -118],
        [112, -130],
        [46, -105],
        [-191, -111],
      ],
      5,
    )
    panel(
      shadow,
      0,
      143,
      [
        [-278, 35],
        [-202, 76],
        [155, 76],
        [101, -63],
        [-245, -63],
        [-278, -34],
      ],
      9,
    )
    panel(
      frost,
      0,
      152,
      [
        [-272, 34],
        [-200, 73],
        [-93, 73],
        [-186, -55],
        [-235, -55],
        [-272, -26],
      ],
      7,
    )
    panel(
      bone,
      0,
      160,
      [
        [-197, 31],
        [-109, 71],
        [116, 71],
        [72, -32],
        [4, -56],
        [-135, -56],
      ],
      10,
    )
    panel(
      blue,
      0,
      157,
      [
        [151, 70],
        [282, 58],
        [339, 10],
        [286, -59],
        [89, -59],
      ],
      7,
    )
    panel(
      hot,
      0,
      162,
      [
        [135, 72],
        [172, 72],
        [112, -53],
        [76, -53],
      ],
      6,
    )
    panel(
      sun,
      0,
      170,
      [
        [141, 74],
        [164, 74],
        [101, -54],
        [80, -54],
      ],
      4,
    )
    panel(
      bone,
      0,
      146,
      [
        [196, 72],
        [289, 72],
        [339, 28],
        [339, 9],
        [167, 9],
      ],
      7,
    )
    panel(
      steel,
      0,
      133,
      [
        [155, -63],
        [330, -63],
        [332, -89],
        [126, -89],
      ],
      3,
    )
    for (const s of [-1, 1]) {
      panel(
        navy,
        s * 84,
        6,
        [
          [-258, 27],
          [-193, 57],
          [-170, 57],
          [-232, 27],
        ],
        2,
      )
      panel(
        shadow,
        s * 86,
        13,
        [
          [-141, -50],
          [37, -50],
          [3, -65],
          [-112, -65],
        ],
        2,
      )
      for (let i = 0; i < 5; i++) box(blue, s * 84, -77, -170 + i * 24, 5, 12, 13, 2, -0.37)
      for (let i = 0; i < 3; i++) box(shadow, s * 87, -20, 162 + i * 32, 6, 47, 15, 2, -0.45)
      panel(hot, s * 90, 1, [
        [-150, -24],
        [-88, -24],
        [-99, -33],
        [-144, -33],
      ])
      panel(navy, s * 90, 1, [
        [-79, -24],
        [-66, -24],
        [-77, -33],
        [-90, -33],
      ])
      panel(navy, s * 90, 1, [
        [-57, -24],
        [-44, -24],
        [-55, -33],
        [-68, -33],
      ])
    }
    stud(-90, 48, 73, 6)
    stud(-90, -22, 38, 6)
    stud(-83, 0, -242, 6)
    stud(-83, -39, -230)
    stud(-85, 45, 233, 6)
    box(shadow, 0, 84, -42, 96, 14, 379, 5)
    box(steel, 0, 94, -70, 82, 9, 303, 3)
    for (let i = 0; i < 6; i++) box(navy, 0, 100, -193 + i * 24, 73, 9, 15, 3)

    // Raised, recessed energy gauge with ceramic side wings.
    panel(
      shadow,
      0,
      86,
      [
        [-26, 95],
        [14, 126],
        [118, 126],
        [164, 88],
      ],
      5,
    )
    panel(
      blue,
      0,
      74,
      [
        [-11, 94],
        [17, 130],
        [112, 130],
        [156, 94],
      ],
      4,
    )
    panel(
      ink,
      0,
      58,
      [
        [19, 132],
        [112, 132],
        [150, 96],
        [72, 96],
      ],
      2,
    )
    for (const s of [-1, 1]) {
      panel(
        steel,
        s * 49,
        14,
        [
          [-51, 90],
          [5, 128],
          [105, 128],
          [163, 90],
        ],
        3,
      )
      panel(
        bone,
        s * 54,
        15,
        [
          [-70, 86],
          [-4, 133],
          [58, 133],
          [5, 88],
        ],
        4,
      )
      panel(
        sun,
        s * 52,
        14,
        [
          [79, 133],
          [112, 133],
          [162, 90],
          [32, 90],
        ],
        3,
      )
      box(shadow, s * 66, 108, 0, 3, 7, 39, 1, 0.63)
      box(blue, s * 63, 112, 86, 4, 10, 22, 1, 0.72)
      box(steel, s * 65, 112, 86, 3, 4, 14, 1, 0.72)
    }
    box(navy, 0, 92, 215, 96, 23, 97, 5)
    for (let i = 0; i < 4; i++) box(steel, 0, 106, 182 + i * 22, 82, 7, 15, 2)
    panel(
      navy,
      0,
      132,
      [
        [252, 70],
        [288, 88],
        [333, 88],
        [381, 23],
        [254, 23],
      ],
      6,
    )
    panel(
      shadow,
      0,
      91,
      [
        [286, 94],
        [333, 94],
        [387, 24],
        [387, -39],
        [318, -39],
      ],
      4,
    )
    panel(
      blue,
      0,
      72,
      [
        [287, 96],
        [332, 96],
        [385, 30],
        [328, 30],
      ],
      6,
    )
    for (const side of [-1, 1]) {
      panel(
        steel,
        57 * side,
        19,
        [
          [303, 85],
          [329, 85],
          [375, 26],
          [374, -21],
          [337, 0],
        ],
        3,
      )
      panel(
        frost,
        59 * side,
        21,
        [
          [312, 83],
          [326, 83],
          [369, 27],
          [369, 8],
          [355, 22],
        ],
        3,
      )
      box(ink, side * 57, -13, 376, 17, 20, 6, 3)
      disc(steel, side * 57, -13, 380, 5, 2, 6)
      box(sun, side * 50, -45, 370, 32, 12, 32, 3)
    }
    box(steel, 0, 11, 392, 89, 42, 26, 5)
    box(navy, 0, 7, 401, 75, 41, 19, 5)
    box(shadow, 0, 2, 409, 57, 39, 11, 3)
    box(ink, 0, -51, 398, 89, 71, 41, 9)
    box(blue, 0, -82, 412, 82, 57, 72, 7)
    box(shadow, 0, -75, 456, 105, 69, 45, 8)
    box(steel, 0, -87, 476, 91, 67, 44, 6)
    box(navy, 0, -92, 481, 83, 61, 51, 5)
    for (let i = 0; i < 3; i++) box(steel, 0, -76 - i * 14, 507, 49, 4, 4, 1)
    for (let i = 0; i < 4; i++) box(shadow, 0, 87 - i * 11, 350 + i * 9, 54, 6, 6, 1, 0.889)
    box(sun, 0, 41, 388, 56, 2, 5, 0, 0.889)
    box(ink, 0, 69, 363, 35, 5, 56, 1, 0.889)
  })
  buildPart(body, glow, ({ box, disc, panel }) => {
    for (let i = 0; i < 2; i++)
      for (const side of [-1, 1])
        box(i === 0 ? light : cold, side * 9, 11 - i * 10, 415, 21, 4, 2, 0, 0, 0, side * 0.44)
    for (let i = 0; i < 4; i++)
      box(i === 0 ? cold : light, 0, 89 - i * 11, 355 + i * 9, 20 - i * 4, 3, 4, 0, 0.889)
    disc(cold, 0, 0, -672, 53, 13)
    disc(light, 0, 0, -672, 54, 7)
    disc(cold, 0, 0, -303, 67, 13)
    for (const s of [-1, 1]) {
      box(cold, s * 63, -4, -413, 3, 21, 213, 1)
      box(light, s * 65, -4, -413, 2, 9, 205)
      panel(light, s * 89, 2, [
        [-249, 30],
        [-198, 54],
        [-183, 54],
        [-234, 30],
      ])
    }
  })
  insignia(body)

  const bars = buildPart(body, glow, ({ box }) => {
    for (let i = 0; i < 4; i++) box(light, 0, 128 - i * 7.5, 122 + i * 8, 42 - i * 5, 3, 6, 0, 0.76)
  })
  const colors = bars.geometry.attributes.color
  const active = new THREE.Color(light),
    inactive = new THREE.Color(blue)
  let previous = 4
  return function setCharge(value) {
    const count = Math.ceil(4 * THREE.MathUtils.clamp(value, 0, 1))
    if (count === previous) return
    previous = count
    for (let i = 0; i < colors.count; i++) {
      const color = i < (colors.count * count) / 4 ? active : inactive
      colors.setXYZ(i, color.r, color.g, color.b)
    }
    colors.needsUpdate = true
  }
}

function makeArm(arm, paint, glow) {
  const sleeve = new THREE.Vector3(-0.56, -0.645, 0.835).normalize()
  const wrist = new THREE.Vector3(-125, -162, -337)
  const up = new THREE.Vector3(0, 1, 0)
  const direction = new THREE.Quaternion().setFromUnitVectors(up, sleeve)
  const tangent = new THREE.Vector3().crossVectors(up, sleeve).normalize()
  const normal = new THREE.Vector3().crossVectors(sleeve, tangent)
  const facing = new THREE.Matrix4().makeBasis(tangent, normal, sleeve)
  function cuff(piece, c, a, b, r1, r2 = r1) {
    const p = wrist.clone().addScaledVector(sleeve, (a + b) / 2)
    const geo = new THREE.CylinderGeometry(r2, r1, b - a, 12)
    piece(geo.applyQuaternion(direction), c, p.x, p.y, p.z)
  }
  buildPart(arm, paint, ({ piece, box: pad }) => {
    cuff(piece, shadow, 0, 144, 61, 84)
    cuff(piece, blue, 102, 488, 88, 110)
    cuff(piece, ink, 59, 99, 81, 83)
    cuff(piece, steel, 89, 96, 84)
    cuff(piece, sun, 101, 127, 88, 90)
    cuff(piece, hot, 127, 135, 91)
    cuff(piece, navy, 135, 162, 95, 96)
    cuff(piece, blue, 162, 177, 98)
    cuff(piece, navy, 177, 257, 95, 104)
    cuff(piece, frost, 219, 287, 107, 114)
    cuff(piece, steel, 51, 60, 79, 81)
    const patch = (c, s, t, y, w, h, d, r) => {
      const center = wrist
        .clone()
        .addScaledVector(sleeve, s)
        .addScaledVector(normal, y)
        .addScaledVector(tangent, t)
      piece(new RoundedBoxGeometry(w, h, d, 1, r).applyMatrix4(facing), c, center.x, center.y, center.z)
    }
    patch(shadow, 131, 0, 83, 88, 25, 123, 8)
    patch(steel, 129, 0, 94, 72, 15, 116, 5)
    patch(navy, 129, 0, 102, 64, 10, 106, 4)
    patch(shadow, 121, 0, 107, 47, 6, 70, 2)
    for (let j = 0; j < 3; j++) patch(sun, 139 - j * 18, 0, 112, 28 - 6 * j, 3, 9, 1)
    patch(blue, 182, 0, 103, 65, 14, 24, 4)
    patch(steel, 188, 0, 111, 35, 5, 6, 2)
    cuff(piece, blue, 30, 51, 74, 78)
    // The palm wraps under the emitter, thumb on the near face.
    pad(shadow, -69, -114, -384, 131, 106, 156, 39, -0.16, -0.36, 0.15)
    pad(navy, -100, -103, -372, 92, 117, 145, 36, -0.33, -0.12, 0.25)
    pad(blue, -117, -109, -357, 66, 94, 114, 27, -0.3, -0.1, 0.2)
    pad(shadow, -126, -92, -338, 52, 62, 111, 19, -0.31, 0.2, 0.33)
    pad(steel, -143, -95, -306, 25, 53, 83, 10, -0.31, 0.2, 0.33)
    pad(blue, -149, -97, -304, 23, 46, 77, 9, -0.31, 0.2, 0.33)
    pad(sun, -159, -100, -303, 14, 29, 12, 3, -0.65, 0.2, 0.33)
    pad(sun, -155, -96, -286, 14, 29, 7, 3, -0.65, 0.2, 0.33)
    for (let i = 0; i < 3; i++) pad(blue, -96 - i * 5, -83 - i * 14, -428, 37, 13, 63, 6, -0.26, -0.21, -0.16)
    pad(shadow, -101, -49, -395, 60, 58, 133, 25, 0.51, 0.06, 0.08)
    pad(blue, -108, -44, -403, 57, 53, 103, 20, 0.51, 0.06, 0.08)
    pad(steel, -122, -38, -407, 26, 37, 69, 9, 0.51, 0.06, 0.08)
    pad(navy, -127, -41, -405, 23, 33, 55, 9, 0.51, 0.06, 0.08)
    pad(shadow, -84, -9, -453, 51, 50, 83, 21, 0.18, -0.25, 0.05)
    pad(blue, -87, -5, -461, 50, 49, 61, 18, 0.18, -0.25, 0.05)
    pad(navy, -105, -2, -464, 22, 30, 42, 10, 0.18, -0.25, 0.05)
    for (let i = 0; i < 4; i++) {
      const z = -464 + i * 43
      pad(shadow, 7, -122, z, 140, 48, 44, 14, -0.25, -0.16, 0.16)
      pad(blue, 52, -97, z, 66, 74, 40, 15, -0.25, -0.16, -0.32)
      pad(navy, 63, -67, z, 47, 43, 38, 13, -0.1, -0.1, -0.15)
      pad(blue, -26, -135, z, 68, 29, 39, 10, -0.2, -0.16, 0.13)
    }
  })
  buildPart(arm, glow, ({ piece }) => cuff(piece, cold, 68, 74, 82))
}

function makePulse(parent) {
  const flash = new THREE.Group()
  flash.position.z = -745
  parent.add(flash)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const ramp = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  ramp.addColorStop(0, '#fff')
  ramp.addColorStop(0.11, '#ecffff')
  ramp.addColorStop(0.26, '#60f8ffb8')
  ramp.addColorStop(0.46, '#28edff50')
  ramp.addColorStop(1, '#00beff00')
  ctx.fillStyle = ramp
  ctx.fillRect(0, 0, 128, 128)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  flash.add(sprite)
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const burst = buildPart(flash, mat, ({ piece }) => {
    piece(new THREE.OctahedronGeometry(1).scale(50, 52, 232), light, 0, 0, -185)
    for (let i = 0; i < 9; i++) {
      const a = (i * PI * 2) / 9
      piece(
        new THREE.OctahedronGeometry(1).scale(6, 7, 102 + 45 * cos(i * 23)),
        light,
        74 * sin(a),
        -74 * cos(a),
        -83,
        0.68,
        0,
        a,
      )
    }
  })
  let life = 0
  flash.visible = false
  return {
    trigger() {
      life = 1
      burst.rotation.z = Math.random() * PI
    },
    update(dt) {
      flash.visible = life > 0
      if (life <= 0) return
      sprite.scale.setScalar(485 * life)
      sprite.material.opacity = life
      burst.scale.set(1, 1, 0.7 + 0.3 * life)
      mat.opacity = life
      life = Math.max(0, life - dt * 13)
    },
  }
}

export function createViewmodel() {
  const group = new THREE.Group()
  const body = new THREE.Group(),
    arm = new THREE.Group()
  group.add(body, arm)
  group.scale.setScalar(0.001)
  const paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x334455, shininess: 38 })
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true })
  const setCharge = makeShell(body, paint, glow)
  makeArm(arm, paint, glow)
  const pulse = makePulse(body)
  let phase = 0
  function update(
    dt,
    elapsed,
    { moving = 0, sprint = 0, ads = 0, recoil = 0, reload = 0, airborne = 0, charge = 1 } = {},
  ) {
    const idle = 1 - ads,
      bob = moving * idle
    phase += dt * (8 + 4 * sprint) * moving
    const tilt = sin(reload * PI),
      reach = tilt ** 3
    group.position.set(
      0.365 * idle + bob * sin(phase) * 0.009 - 0.045 * tilt - 0.026 * sprint,
      -0.267 +
        0.096 * ads +
        idle * (cos(elapsed * 2) * 0.002 + bob * cos(2 * phase) * 0.006) -
        0.012 * airborne +
        0.012 * recoil -
        0.015 * tilt -
        0.04 * sprint,
      -0.676 - 0.042 * ads + 0.05 * recoil + 0.026 * tilt,
    )
    group.rotation.set(
      0.081 * idle + 0.044 * recoil + 0.24 * tilt - 0.12 * sprint,
      0.095 * idle + 0.12 * tilt + 0.18 * sprint,
      -0.082 * idle + 0.012 * recoil + 0.6 * tilt - 0.2 * sprint + bob * 0.012 * cos(phase),
      'YXZ',
    )
    arm.position.set(-26 * reach, -174 * reach, 320 * reach)
    setCharge(reload > 0 ? THREE.MathUtils.smoothstep(reload, 0.27, 0.86) : charge)
    pulse.update(dt)
    glow.color.setScalar(1 + 0.08 * cos(elapsed * 3) + recoil * 2 - 0.65 * reach)
  }
  update(0, 0)
  return { group, update, fire: pulse.trigger }
}
