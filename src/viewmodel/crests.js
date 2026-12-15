import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, RingGeometry } from 'three'
import { loop, shell } from './shell.js'

const ink = 0x12161d, coal = 0x20232b, graphite = 0x313743, slate = 0x424c59
const edge = 0x626c78, nickel = 0x9aabb6, ivory = 0xe6e0c9, amber = 0xd99c57
const sides = [-1, 1]

// Bake the dark glass, sky gradient and glints into one shallow dome. Its
// smoothly changing normal also moves a highlight during the inspection pose.
// No separate transparent pass or panorama needed in the hand camera.
function glass({ piece }, y, z, radius, tint, warm) {
  const count = 32
  const xyz = [], normals = [], colors = []
  function vertex(i, r) {
    const a = i * Math.PI * 2 / count
    const x = Math.cos(a) * r, v = Math.sin(a) * r
    xyz.push(x * radius, v * radius, radius * 0.19 * (1 - r * r))
    normals.push(0.32 * x, 0.32 * v, Math.sqrt(1 - 0.1024 * r * r))
    // Off-axis cool reflection, a curved horizon, and a faint warm bounce.
    const sky = Math.max(0, v - x * 0.33 - 0.2) * (1 - r ** 6)
    const band = Math.exp(-((v - x * 0.41 - 0.25 + r * r * 0.2) ** 2) * 45)
    const glint = Math.exp(-((x + 0.43) ** 2 * 25 + (v - 0.46) ** 2 * 49))
    const pool = Math.exp(-((x - 0.36) ** 2 * 9 + (v - 0.22) ** 2 * 12))
    const bounce = Math.max(0, -v) * Math.exp(-((r - 0.87) ** 2) * 180)
    const gleam = Math.exp(-((x + 0.494) ** 2 * 59 + (v - 0.494) ** 2 * 520))
    const value = (0.034 + 0.42 * sky + 0.052 * band + 0.69 * glint + 0.26 * pool) * (1 - r ** 12)
    if (warm) {
      // Gold highlight and a deep blue-violet rim on the Marshal's glass.
      const core = Math.exp(-((x - 0.22) ** 2 * 31 + (v - 0.4) ** 2 * 45))
      const halo = (1 - r ** 4) * Math.exp(-((x - 0.22) ** 2 * 4 + (v - 0.22) ** 2 * 6))
      colors.push(
        0.018 + value * 0.15 + halo * 0.64 + core * 1.86,
        0.016 + value * 0.22 + halo * 0.42 + core * 1.16,
        0.038 + value * 0.38 + halo * 0.24 + core * 0.58,
      )
      return
    }
    colors.push(
      0.003 + value * tint[0] + 0.102 * bounce + 0.35 * gleam,
      0.006 + value * tint[1] + 0.071 * bounce + 0.38 * gleam,
      0.011 + value * tint[2] + 0.043 * bounce + 0.39 * gleam,
    )
  }
  let prev = 0
  for (const r of [0.27, 0.46, 0.59, 0.7, 0.78, 0.87, 0.95, 1]) {
    for (let i = 0; i < count; i++) {
      vertex(i, prev)
      vertex(i, r)
      vertex(i + 1, r)
      if (prev) {
        vertex(i, prev)
        vertex(i + 1, r)
        vertex(i + 1, prev)
      }
    }
    prev = r
  }
  const surface = new BufferGeometry()
  surface.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  surface.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  surface.setAttribute('color', new Float32BufferAttribute(colors, 3))
  piece(surface, 0x263449, 0, y, z)
}

// Each row sets a different span, shoulder size, position and reflected hue.
const lenses = {
  warden:   [-426, -153, 57, 151, [0.62, 0.51, 0.43]],
  marshal:  [-310,   18, 53, 168, [0.60, 0.50, 0.45]],
  outlaw:   [-346,   43, 47, 153, [0.59, 0.43, 0.35]],
  operator: [-461,   65, 67, 193, [0.42, 0.49, 0.59]],
}

export function lensHeight(id) {
  return lenses[id]?.[3] / 1000
}

function optic(id, h, tools) {
  const { panel, box, disc, piece } = tools
  const [front, back, r, y, tint] = lenses[id]
  const long = id === 'marshal' || id === 'operator'
  const cut = long ? 36 : id === 'warden' ? 12 : 28
  // Use open, joined surfaces. The annular lip leaves the recessed glass
  // visible even at a shallow camera angle without stacked coplanar discs.
  let z = front, radius = r
  const phase = Math.PI / cut
  function join(c, next, size) {
    const geo = new CylinderGeometry(size, radius, next - z, cut, 1, true, phase)
    piece(geo, c, 0, y, (next + z) / 2, Math.PI / 2)
    z = next
    radius = size
  }
  piece(new CylinderGeometry(r, r, 2, cut, 1, false, phase), ink, 0, y, front, Math.PI / 2)
  join(graphite, front + 6, r + 2)
  join(coal, front + r, r + 2)
  join(slate, front + r + 5, r)
  join(graphite, front + r * 1.8, 0.69 * r)
  join(coal, back - r * 1.85, 0.69 * r)
  join(slate, back - r * 1.35, r * 0.92)
  join(ink, back - r * 1.2, r * 0.93)
  join(graphite, back - 19, r)
  join(edge, back - 15, r + 1.5)
  join(coal, back - 3, r + 1.5)
  join(slate, back, r - 1)
  const inner = 0.78 * r
  piece(new RingGeometry(inner - 0.25, r - 1, cut, 1, phase), ink, 0, y, back)
  piece(new RingGeometry(r - 3.5, r - 2, cut, 1, phase), slate, 0, y, back + 0.4)
  for (const s of sides) {
    const x = s * (long ? r - 7 : r - 8)
    box(graphite, x, y, back + 0.5, 2, 7, 1.5)
    box(edge, x, y + 2, back + 1, 2, 2, 1)
  }
  // Reverse the winding of the inner band so the near edge catches light.
  const lining = new CylinderGeometry(inner, inner, 11, 32, 1, true).scale(-1, 1, 1)
  lining.computeVertexNormals()
  piece(lining, id === 'marshal' ? ink : coal, 0, y, back - 5.5, Math.PI / 2)
  piece(new RingGeometry(inner - 1.7, inner, 32), id === 'marshal' ? graphite : edge, 0, y, back - 10)
  glass(tools, y, back - 11, inner, tint, id === 'marshal')
  const centre = (front + back) / 2
  const span = id === 'marshal' ? 42 : long ? 54 : 32
  const foot = id === 'marshal' ? 88 : h
  const bridge = y - 0.63 * r
  shell(piece, graphite, [[centre - span - 44, 19, 23, foot, 7],
    [centre - span - 17, 32, 33, foot + 12, 8], [centre + span + 21, 32, 37, foot + 12, 8],
    [centre + span + 46, 24, 39, foot, 6]])
  for (const s of sides) {
    const z = centre + s * span
    shell(piece, coal, [[z - 23, 26, foot, foot + 14, 5], [z - 12, 24, foot, bridge + 6, 6],
      [z + 12, 24, foot, bridge + 6, 6], [z + 23, 26, foot, foot + 14, 5]])
    box(slate, 0, foot + 14, z, 53, 7, 25, 3)
    disc(ink, 0, y, z, r * 0.85, 24, 20)
    disc(slate, 0, y, z + s * 8, r * 0.88, 6, 20)
  }
  if (id === 'warden') {
    for (const s of sides) {
      const x = s * 0.86 * r
      panel(ink, x, 12, [[front + 12, h], [front + 37, y], [front + 58, y + 19],
        [back - 54, y + 19], [back - 28, y - 5], [back - 47, h]], 2)
      panel(slate, x + 7 * s, 2, [[front + 47, y - 9], [front + 60, y + 10],
        [back - 61, y + 10], [back - 43, y - 9], [back - 57, y - 20]], 1)
      for (let i = 0; i < 3; i++)
        box(coal, x + 9 * s, y - 4, front + 74 + i * 18, 3, 20, 9, 0, -0.39)
      box(amber, s * (r - 4), y, back + 1, 3, 6, 2)
    }
  }

  if (id === 'outlaw') {
    // Two broad scalloped cuffs, separated from the centre band.
    for (const z of [front + 38, back - 39]) {
      disc(coal, 0, y, z, r + 3, 38, 20)
      disc(edge, 0, y, z + 18, r + 3.5, 3, 20)
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5
        box(graphite, Math.sin(a) * (r + 2), y + Math.cos(a) * (r + 2), z, 18, 6, 32, 0, 0, 0, -a)
      }
    }
  }
  const cap = id === 'operator' ? 27 : id === 'marshal' ? 19 : 16
  const top = y + 0.75 * r + (id === 'marshal' ? 12 : 0)
  if (id === 'marshal') piece(new CylinderGeometry(cap, cap + 4, 22, 20), graphite, 0, top - 15, centre)
  disc(graphite, 0, y, centre, cap - 3, r * 2, 16, true)
  for (const s of sides) {
    disc(ink, s * r, y, centre, cap, 12, 16, true)
    disc(slate, s * (r + 6), y, centre, cap - 4, 5, 16, true)
    box(coal, s * (r + 9), y, centre, 2, cap, 4, 0, 0.56)
  }
  piece(new CylinderGeometry(cap, cap - 3, 18, 20), ink, 0, top, centre)
  piece(new CylinderGeometry(cap - 2, cap, 8, 20), slate, 0, top + 12, centre)
  box(nickel, 0, top + 17, centre + 6, 2, 3, cap - 6)
  if (id === 'marshal') {
    shell(piece, coal, [[-255,26,46,66,6], [-226,35,44,77,9],
      [-106,36,46,80,8], [-62,32,53,75,6]])
    shell(piece, slate, [[-247,24,68,89,7], [-222,40,72,97,8],
      [-89,40,72,98,7], [-68,33,73,93,7]])
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10
      box(ink, Math.cos(a) * cap, top + 11, centre + Math.sin(a) * cap, 2, 8, 3, 0, -a)
      box(coal, -r, y + cap * Math.cos(a), centre + cap * Math.sin(a), 10, 3, 3, 0, a)
    }
    for (const s of sides) {
      panel(graphite, s * 20, 13, [[centre - 76, foot], [centre - 60, bridge],
        [centre - 28, bridge], [centre - 41, foot + 13], [centre + 37, foot + 13],
        [centre + 22, bridge], [centre + 61, bridge], [centre + 86, foot]], 3)
      panel(ink, s * 40, 2, [[-214,79], [-202,87], [-126,87], [-121,77], [-189,78]], 1)
      disc(edge, s * 38, 82, -109, 5, 8, 12, true)
    }
  } else if (id === 'operator') {
    for (let i = 0; i < 22; i++) {
      const a = i * 2 * Math.PI / 22
      box(i === 0 ? edge : coal, Math.sin(a) * r * 0.97, y + Math.cos(a) * r * 0.97,
        back - r * 0.75, 5, 5, 0.53 * r, 0, 0, 0, -a)
    }
  }
}

// The crest is a separate moving piece. Its underside is inset so there is
// no light leak at the shoulder during either the idle or the raised pose.
function bridge({ piece, box, panel }, z, h, w, span) {
  const front = z - span
  for (const side of sides) {
    panel(coal, side * (w - 7), 12, [[front, h - 9], [front + 27, h + 14],
      [z - 13, h + 14], [z, h + 4], [z - 26, h - 7], [front + 14, h - 9]], 2)
    box(edge, side * (w - 1), h + 11, z - span * 0.47, 3, 3, span - 48)
  }
  shell(piece, graphite, [[front + 3, w - 10, h, h + 6, 3], [front + 30, w, h + 6, h + 24, 6],
    [z - 21, w, h + 6, h + 24, 6], [z, w - 3, h + 5, h + 16, 4]])
  box(ink, 0, h + 7, z - 6, w * 1.6, 14, 12, 3)
  box(slate, 0, h + 24, z - span * 0.46, w, 2, span - 52, 1)
  // A hollow enamel triangle follows the sloped face, so there is no
  // floating decal when the bridge rotates into profile.
  const points = [], normals = []
  const add = (x, d) => {
    points.push(x, h + 16.65 + 8 * d / 21, z - d)
    normals.push(0, .9345, .356)
  }
  const outer = [[-12,2], [12,2], [0,21]], inner = [[-6,5], [6,5], [0,15]]
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3
    for (const point of [outer[i], outer[j], inner[j], outer[i], inner[j], inner[i]]) add(...point)
  }
  const mark = new BufferGeometry()
  mark.setAttribute('position', new Float32BufferAttribute(points, 3))
  mark.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  piece(mark, 0xffac4a)
}

function wings({ piece, panel, disc }, z, h, half, rise, span, bead, light) {
  const top = h + rise
  shell(piece, coal, [[z - span - 13, half - 7, h - 9, h + 2, 4],
    [z - span + 8, half + 6, h - 10, h + 13, 7], [z + 4, half + 6, h - 6, h + 11, 5]])
  for (const s of sides) {
    panel(graphite, s * half, 10, [[z - span, h], [z - span + 7, top - 9],
      [z - span + 16, top], [z - 8, top], [z + 4, h + 12], [z, h]], 2)
    panel(coal, s * (half + 7), 2, [[z - span + 6, h + 5], [z - span + 16, top - 6],
      [z - 14, top - 6], [z - 4, h + 6]], 1)
    if (light) disc(amber, s * half, top - 8, z - 4, 3.1, 6, 12)
  }
  if (bead) {
    const r = Math.min(half - 6, 13)
    const y = top - r + 1
    panel(ink, 0, r * 1.8, [[z - 35, h + 7], [z - 22, y - r + 4],
      [z - 11, y - r + 4], [z - 9, h + 6]], 1)
    loop(piece, coal, y, z - 17, r, r * 0.59, 12)
  }
}

export function crest(id, [, width], g) {
  const { piece, box, panel, disc } = g
  const h = width >= 54 ? 57 : 46
  if (lenses[id]) optic(id, h + 10, g)
  switch (id) {
    case 'stinger':
      bridge(g, -154, h, 29, 120)
      wings(g, -69, h, 24, 34, 47, false, false)
      box(ink, 0, h + 12, -98, 31, 12, 29, 4)
      for (const s of sides) disc(ivory, s * 12, h + 18, -83, 2.7, 5)
      break
    case 'spectre':
      bridge(g, -211, h, 32, 90)
      wings(g, -128, h, 23, 38, 57, false, false)
      shell(piece, graphite, [[-167, 29, 36, 55, 8], [-115, 35, 36, 69, 9], [-74, 35, 35, 65, 12],
        [-30, 26, 40, 53, 5]])
      for (const s of sides) {
        panel(ink, s * 44, 62, [[-44, 52], [-25, 63], [-12, 60], [3, 51], [-17, 39], [-35, 40]], 3)
        box(slate, s * 49, 62, -24, 57, 8, 24, 3, 0, -s * 0.12)
        for (let i = 0; i < 4; i++) box(ink, s * (50 + i * 7), 56, -9, 3, 12, 7)
      }
      box(coal, 0, 52, -19, 71, 27, 46, 6)
      box(slate, 0, 65, -19, 53, 7, 42, 3)
      break
    case 'bucky':
      shell(piece, graphite, [[-328,23,37,61,7], [-306,40,34,71,10],
        [-226,41,38,70,8], [-188,24,48,66,7], [-172,18,47,59,5]])
      for (const s of sides) {
        panel(graphite, s * 36, 14, [[-307,54], [-293,109], [-285,116],
          [-255,116], [-222,64], [-226,56]], 3)
        panel(coal, s * 44, 3, [[-294,68], [-283,103], [-276,104], [-260,70]], 1)
        panel(slate, s * 46, 2, [[-290,71], [-282,95], [-278,96], [-266,71]], 0.5)
        disc(coal, s * 18, 105, -239, 7, 19, 16)
        disc(amber, s * 18, 105, -229, 4, 4, 16)
      }
      box(ink, 0, 83, -246, 57, 28, 22, 6)
      box(slate, 0, 80, -234, 55, 8, 9, 3)
      loop(piece, coal, 104, -236, 15, 8, 14)
      loop(piece, edge, 104, -229, 10, 8, 2)
      break
    case 'judge':
      wings(g, -123, h, 30, 67, 57, true, false)
      panel(coal, 0, 38, [[-163, 64], [-157, 95], [-137, 99], [-119, 71]], 3)
      disc(ink, 0, 83, -126, 8, 11)
      for (const s of sides) {
        panel(graphite, s * 17, 9, [[-545, 36], [-535, 83], [-523, 80], [-512, 34]], 2)
        box(coal, s * 22, 58, -416, 10, 32, 21, 2, -0.14)
      }
      break
    case 'bulldog':
      for (const s of sides) {
        panel(slate, s * 21, 13, [[-486, 28], [-443, 72], [-304, 72], [-279, 46], [-314, 37],
          [-337, 55], [-420, 55], [-448, 28]], 3)
      }
      bridge(g, -315, 65, 32, 138)
      break
    case 'guardian':
      bridge(g, -301, h, 33, 112)
      wings(g, -79, h, 28, 49, 55, true, false)
      disc(ivory, 0, h + 37, -97, 6.9, 2, 20)
      box(coal, 0, h + 5, -112, 69, 12, 91, 4)
      for (const s of sides) {
        box(slate, s * 25, h + 4, -218, 6, 8, 171, 3)
        disc(coal, s * 36, h + 17, -113, 9, 7, 16, true)
      }
      break
    case 'phantom':
      bridge(g, -202, h, 35, 119)
      wings(g, -51, h, 24, 39, 68, false, false)
      shell(piece, coal, [[-133, 21, 44, 54, 5], [-81, 23, 47, 80, 7], [-60, 24, 47, 76, 7]])
      loop(piece, ink, 76, -68, 11, 5.5, 12)
      for (const s of sides) disc(amber, s * 13, 71, -57, 3.4, 9)
      break
    case 'vandal':
      wings(g, -301, 39, 23, 44, 54, false, true)
      bridge(g, -114, h, 37, 138)
      for (const s of sides) {
        box(slate, s * 30, 50, -263, 6, 6, 76, 2)
        box(ink, s * 40, 41, -211, 8, 24, 52, 3)
        box(edge, s * 42, 50, -222, 8, 4, 21, 1)
      }
      break
    case 'warden':
      wings(g, -42, h, 29, 47, 62, true, false)
      for (const s of sides) {
        box(ink, s * 53, 47, 35, 49, 17, 31, 6, 0, -s * 0.34, s * 0.16)
        box(slate, s * 51, 54, 33, 39, 6, 25, 2, 0, -s * 0.34, s * 0.16)
      }
      shell(piece, coal, [[-37,29,41,53,5], [-16,33,38,67,9], [35,42,31,57,9], [61,30,30,49,7]])
      box(graphite, 0, 60, 13, 54, 6, 63, 3, 0.18)
      for (const s of sides) box(slate, s * 51, 47, 47, 27, 7, 7, 2, 0, -s * 0.34)
      break
    case 'ares':
      bridge(g, -187, h, 39, 123)
      wings(g, -27, h, 32, 55, 68, true, false)
      box(coal, 0, 75, -54, 81, 35, 64, 9)
      box(ink, 0, 76, -21, 70, 9, 4, 2)
      box(amber, 0, 75, -18, 48, 2, 2)
      disc(graphite, 0, 79, -62, 24, 90, 20, true)
      for (const s of sides) disc(ink, s * 45, 79, -62, 15, 5, 20, true)
      break
    case 'odin':
      bridge(g, -220, h, 42, 135)
      shell(piece, slate, [[-254, 26, 48, 68, 8], [-205, 37, 43, 73, 11], [-151, 40, 38, 60, 8]])
      break
  }
}
