import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, RingGeometry } from 'three'

const ink = 0x12161d, coal = 0x20232b, graphite = 0x313743, slate = 0x424c59
const edge = 0x626c78, nickel = 0x9aabb6, ivory = 0xe6e0c9, amber = 0xd99c57
const sides = [-1, 1]

// Bake the dark glass, sky gradient and glints into one shallow dome. Its
// smoothly changing normal also moves a highlight during the inspection pose.
// No separate transparent pass or panorama needed in the hand camera.
function glass({ piece }, y, z, radius, tint) {
  const count = 32
  const xyz = [], normals = [], colors = []
  function vertex(i, r) {
    const a = i * Math.PI * 2 / count
    const x = Math.cos(a) * r, v = Math.sin(a) * r
    xyz.push(x * radius, v * radius, radius * 0.16 * (1 - r * r))
    normals.push(0.32 * x, 0.32 * v, Math.sqrt(1 - 0.1024 * r * r))
    // Off-axis cool reflection, a curved horizon, and a faint warm bounce.
    const sky = Math.max(0, v - x * 0.33 - 0.2) * (1 - r ** 6)
    const band = Math.exp(-((v - x * 0.41 - 0.25 + r * r * 0.2) ** 2) * 45)
    const glint = Math.exp(-((x + 0.48) ** 2 * 18 + (v - 0.52) ** 2 * 69))
    const bounce = Math.max(0, -v) * Math.exp(-((r - 0.87) ** 2) * 180)
    const gleam = Math.exp(-((x + 0.494) ** 2 * 59 + (v - 0.494) ** 2 * 520))
    const value = (0.02 + 0.53 * sky + 0.086 * band + 0.43 * glint) * (1 - r ** 12)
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
  guardian: [-211, -45, 31, [0.22, 0.59, 0.79]],
  warden: [-260, -13, 40, [0.61, 0.52, 0.39]],
  marshal: [-342, 18, 42, [0.21, 0.64, 0.68]],
  outlaw: [-289, 43, 48, [0.62, 0.4, 0.3]],
  operator: [-405, 65, 55, [0.23, 0.47, 0.79]],
}

function optic(id, h, tools) {
  const { panel, box, disc, piece } = tools
  const [front, back, r, tint] = lenses[id]
  const y = h + 14 + r
  const small = id === 'guardian'
  const long = id === 'marshal' || id === 'operator'
  const cut = long ? 28 : small ? 8 : 12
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
  piece(lining, coal, 0, y, back - 5.5, Math.PI / 2)
  piece(new RingGeometry(inner - 1.7, inner, 32), edge, 0, y, back - 10)
  glass(tools, y, back - 11, inner, tint)
  const centre = (front + back) / 2
  const span = long ? 57 : 37
  for (const s of sides) {
    const z = centre + s * span
    box(coal, 0, h + 14, z, r * 1.2, 28, 27, 5)
    disc(ink, 0, y, z, r * 0.85, 24, 20)
    disc(slate, 0, y, z + s * 8, r * 0.88, 6, 20)
  }
  if (id === 'warden' || id === 'outlaw') {
    for (const s of sides) {
      const x = s * 0.86 * r
      panel(ink, x, 12, [[front + 12, h], [front + 37, y], [front + 58, y + 19],
        [back - 54, y + 19], [back - 28, y - 5], [back - 47, h]], 2)
      panel(slate, x + 7 * s, 2, [[front + 47, y - 9], [front + 60, y + 10],
        [back - 61, y + 10], [back - 43, y - 9], [back - 57, y - 20]], 1)
      for (let i = 0; i < (id === 'outlaw' ? 5 : 3); i++)
        box(coal, x + 9 * s, y - 4, front + 74 + i * 18, 3, 20, 9, 0, -0.39)
    }
  }
  if (id === 'warden') {
    fins(tools, h, 30, 22, 30, 36, 9, edge)
    for (const s of sides) box(amber, s * (r - 4), y, back + 1, 3, 6, 2)
  }
  if (small) {
    for (const s of sides) {
      box(graphite, s * 21, h + 5, 1, 8, 10, 66, 2)
      box(edge, s * 21, h + 10, 6, 4, 2, 30)
    }
    return
  }
  const cap = id === 'operator' ? 27 : id === 'marshal' ? 19 : 16
  const top = y + 0.75 * r
  disc(graphite, 0, y, centre, cap - 3, r * 2, 16, true)
  for (const s of sides) {
    disc(ink, s * r, y, centre, cap, 12, 16, true)
    disc(slate, s * (r + 6), y, centre, cap - 4, 5, 16, true)
    box(coal, s * (r + 9), y, centre, 2, cap, 4, 0, 0.56)
  }
  piece(new CylinderGeometry(cap, cap - 3, 18, 20), ink, 0, top, centre)
  piece(new CylinderGeometry(cap - 2, cap, 8, 20), slate, 0, top + 12, centre)
  box(nickel, 0, top + 17, centre + 6, 2, 3, cap - 6)
  if (long) {
    for (let i = 0; i < 22; i++) {
      const a = i * 2 * Math.PI / 22
      box(i === 0 ? edge : coal, Math.sin(a) * r * 0.97, y + Math.cos(a) * r * 0.97,
        back - r * 0.75, 5, 5, 0.53 * r, 0, 0, 0, -a)
    }
  }
}

// An open frame with raked shoulders. The small changes to the front and
// rear spans make the silhouette readable at the foreshortened idle pose.
function canopy({ panel, box }, h, front, back, width, rise, sweep, bevel) {
  const top = h + rise
  for (const s of sides) {
    const x = s * (width - 5)
    panel(coal, x, 8, [[front, h], [front + sweep, top], [back - sweep, top],
      [back, h], [back - 15, h], [back - sweep - 14, top - 10],
      [front + sweep + 14, top - 10], [front + 15, h]], 2)
    box(edge, x + 5 * s, top - 4, (back + front) / 2, 3, 4, back - front - 2 * sweep - 6)
  }
  box(graphite, 0, top - 4, (back + front) / 2, width * 2, 13, back - front - 2 * sweep + 4, bevel)
  box(ink, 0, top + 2, (back + front) / 2, width, 3, back - front - 2 * sweep - 8)
}

function fins({ panel, box }, h, z, w, rise, span, tilt, color) {
  for (const s of sides) {
    const x = s * w
    panel(graphite, x, 9, [[z - span, h], [z - span + tilt, h + rise], [z, h + rise],
      [z + 8, h + 11], [z + 1, h]], 2)
    panel(ink, x + 6 * s, 2, [[z - span + 12, h + 6], [z - span + tilt + 6, h + rise - 6],
      [z - 6, h + rise - 6], [z - 1, h + 8]])
    box(color, x, h + rise - 6, z + 3, 6, 3, 4, 0, Math.atan2(8, rise - 11))
  }
  box(coal, 0, h + 4, z - span * 0.4, w * 2 + 4, 12, span * 0.8, 4)
}

export function crest(id, [, width], g) {
  const { box, panel } = g
  const h = (width >= 54 ? 57 : 46) + 10
  const half = Math.min(width - 13, 31)
  panel(coal, 0, 2 * half, [[-301, h - 10], [-289, h], [32, h], [47, h - 10],
    [38, h - 17], [-285, h - 17]], 2)
  if (lenses[id]) return optic(id, h, g)

  switch (id) {
    case 'stinger':
      fins(g, h, 19, 20, 33, 57, 23, ivory)
      for (let i = 0; i < 9; i++) box(graphite, 0, h + 4, -258 + i * 23, 44, 9, 16, 0, -0.21)
      break
    case 'spectre':
      canopy(g, h, -183, -42, 29, 41, 25, 6)
      box(slate, 0, h + 6, -17, 44, 12, 47, 6)
      for (const s of sides) box(nickel, s * 13, h + 12, -11, 3, 3, 22)
      break
    case 'bucky':
      box(graphite, 0, h + 3, -121, 20, 10, 304, 5)
      for (const s of sides) {
        box(ink, 13 * s, h + 7, 3, 10, 17, 44, 4)
        box(edge, 13 * s, h + 16, 10, 4, 2, 19)
      }
      box(amber, 0, h + 11, -228, 6, 8, 30, 3)
      break
    case 'judge':
      fins(g, h, 12, 29, 41, 101, 51, amber)
      for (let i = 0; i < 6; i++) box(graphite, 0, h + 5, -269 + i * 31, 58, 13, 22, 3)
      box(ink, 0, h + 19, -2, 50, 30, 42, 5)
      box(slate, 0, h + 20, 19, 36, 17, 7, 3)
      for (let i = -1; i <= 1; i++) box(coal, i * 8, h + 20, 23, 4, 10, 3)
      break
    case 'bulldog':
      canopy(g, h, -293, 26, 24, 44, 49, 3)
      for (let i = 0; i < 8; i++) box(graphite, 0, h + 48, -229 + i * 26, 34, 5, 15)
      break
    case 'phantom':
      for (const s of sides) {
        panel(graphite, s * 20, 14, [[-260, h], [-204, h + 13], [-101, h + 14],
          [-42, h + 45], [-12, h + 43], [9, h + 9], [-6, h]], 4)
        panel(ink, s * 30, 2, [[-109, h + 6], [-39, h + 35], [-17, h + 34], [-4, h + 9]], 1)
        box(slate, s * 20, h + 27, 0, 11, 29, 5, 2, 0.55)
        box(amber, s * 20, h + 32, 1, 5, 4, 6, 1, 0.55)
      }
      box(coal, 0, h + 11, -26, 38, 22, 37, 7)
      box(graphite, 0, h + 16, -160, 58, 16, 97, 6)
      box(ink, 0, h + 25, -160, 46, 4, 68, 2)
      box(edge, 0, h + 26, -144, 34, 2, 4)
      box(amber, 0, h + 26, -136, 13, 3, 3)
      break
    case 'vandal':
      panel(ink, 0, 49, [[-81, h], [-32, h + 21], [12, h + 21], [38, h + 5], [38, h]], 3)
      for (const s of sides) {
        panel(graphite, s * 23, 12, [[-76, h], [-44, h + 31], [-4, h + 33],
          [16, h + 46], [27, h + 46], [27, h + 19], [39, h]], 2)
        panel(ink, s * 30, 3, [[-51, h + 11], [-35, h + 24], [10, h + 24], [21, h + 9]], 1)
        for (let i = 0; i < 3; i++) box(slate, s * 32, h + 17, -30 + i * 14, 3, 13, 6, 0, -0.43)
        box(amber, s * 23, h + 40, 29, 7, 3, 3)
      }
      // A shallow folded cover breaks up the long top plane.
      panel(graphite, 0, 57, [[-258, h + 4], [-235, h + 27], [-184, h + 27],
        [-151, h + 15], [-170, h + 5]], 3)
      box(ink, 0, h + 21, -163, 48, 3, 21, 1, 0.35)
      for (const s of sides) box(amber, 7 * s, h + 23, -162, 9, 2, 4, 0, 0.35)
      box(coal, 0, h + 13, 26, 26, 6, 17, 1, 0.55)
      box(edge, 0, h + 16, 28, 12, 3, 4, 0, 0.55)
      panel(graphite, 0, 34, [[-282, h], [-253, h + 15], [-104, h + 15], [-53, h]], 3)
      for (const s of sides) box(slate, s * 13, h + 18, -173, 4, 3, 151)
      for (let i = 0; i < 4; i++) box(ink, 0, h + 18, -177 + i * 16, 16, 2, 7)
      break
    case 'ares':
      canopy(g, h, -252, -112, 32, 55, 37, 4)
      fins(g, h, 11, 23, 31, 60, 11, edge)
      break
    case 'odin':
      canopy(g, h, -129, 28, 39, 59, 26, 3)
      for (let i = 0; i < 5; i++) box(slate, 0, h + 64, -86 + i * 18, 62, 6, 11)
      for (const s of sides) {
        panel(graphite, s * 27, 9, [[-293, h], [-248, h + 19], [-146, h + 19], [-111, h]], 3)
        box(edge, s * 27, h + 22, -199, 5, 3, 88)
      }
      break
  }
}
