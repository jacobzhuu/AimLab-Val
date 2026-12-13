import * as T from 'three'

// Sweep the two halves of the shell from the same stations. A shared edge
// keeps the enamel, the two gold bands and the fluted recess in contact.
// Within a strip the normals blend lengthwise; at a ridge they split.
export function solsticeShell() {
  // Register the side artwork to the animation socket. Coordinates are in
  // the 1509 × 809 reference. The slanted ends use different U at each edge.
  const point = (u, v) => [(u - 878) * 0.95, (302 - v) * 0.95]
  // Gold crest, lower edge of the pearl, outer half-width, and charcoal base.
  // The two long, straight highlights break at the same point as the pale panel.
  const stations = [
    [511, 248, 526, 295, 46, 532, 309],
    [519, 246, 535, 295, 49, 540, 321],
    [567, 236, 573, 295, 49, 577, 336],
    [580, 234, 587, 295, 49, 592, 339],
    [589, 247, 596, 295, 49, 605, 341],
    [644, 247, 646, 295, 49, 647, 347],
    [660, 247, 660, 295, 49, 665, 349],
    [737, 247, 737, 295, 49, 739, 352],
    [745, 247, 745, 295, 49, 746, 352],
    [750, 251, 752, 295, 49, 753, 352],
    [788, 251, 790, 295, 49, 791, 350],
    [823, 251, 824, 286, 49, 823, 350],
    [829, 247, 830, 284, 49, 831, 349],
    [908, 247, 908, 264, 49, 907, 334],
    [934, 233, 929, 259, 48, 930, 326],
    [944, 234, 937, 257, 46, 953, 320],
  ]
  const sections = stations.map(([u, crest, v, edge, w, end, base]) => {
    const at = (fraction, px, py) => {
      const [z, y] = point(px, py)
      return [w * fraction, y, z]
    }
    // A low channel carries the detachable ornament. Raised shoulders frame
    // its gold centre without turning the whole roof into a purple highlight.
    const channel = u >= 644 && u <= 829
    const top = channel ? 259 : 248
    const lip = Math.max(252, crest + 6)
    const middle = (s) => [u + (v - u) * s, lip + (edge - lip) * s]
    return [
      at(0, u, top + 0.4),
      at(0.37, u, top),
      at(0.45, u, top - 1),
      at(0.51, u, crest + 2),
      at(0.61, u, crest),
      at(0.89, u, crest),
      at(0.96, u + 1, lip - 2),
      at(0.95, u + 1, lip),
      at(0.99, ...middle(0.1)),
      at(1, ...middle(0.56)),
      at(0.99, ...middle(0.92)),
      at(0.98, v, edge),
      at(1.02, v, edge + 1.2),
      at(1.02, v + 1, edge + 6.7),
      at(0.94, v + 2, edge + 8.2),
      at(0.89, v + 3, edge + 9),
      at(0.94, (end + v) / 2, edge + 9 + (base - edge - 9) * 0.3),
      at(0.83, end, base - 6),
      at(0.56, end, base),
      at(0, end, base + 1),
    ]
  })
  const metal = new Map([
    [2, 0xe3b96c],
    [3, 0xffedbc],
    [4, 0xfffbdd],
    [5, 0xffe393],
    [11, 0xfff9ae],
    [12, 0xfffdeb],
    [13, 0xd49c45],
  ])
  const paint = [
    0x2a2934, 0x625e6f, 0, 0, 0, 0, 0x584d46, 0xe2dcea, 0xfffcfa, 0xfaf7fc, 0xd2cdda, 0, 0, 0, 0x14131b,
    0x3e3d4b, 0x2c2c32, 0x181922, 0x25252d,
  ]
  function bands(piece, gold) {
    for (const side of [-1, 1]) {
      for (let edge = 0; edge < paint.length; edge++) {
        if (gold !== metal.has(edge)) continue
        const xyz = [],
          indices = []
        for (const section of sections) {
          const i = xyz.length / 3
          for (const j of [edge, edge + 1]) {
            const [x, y, z] = section[j]
            xyz.push(side * x, y, z)
          }
          if (!i) continue
          if (side === 1) indices.push(i - 2, i, i - 1, i - 1, i, i + 1)
          else indices.push(i - 2, i - 1, i, i - 1, i + 1, i)
        }
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
        g.setIndex(indices)
        g.computeVertexNormals()
        piece(g, gold ? metal.get(edge) : paint[edge])
      }
    }
    if (gold) return
    for (const section of [sections[0], sections.at(-1)]) {
      // Triangulate in the cross-section plane, then restore each vertex's
      // longitudinal offset so the slanted silhouettes remain watertight.
      const perimeter = section.concat(
        section
          .slice(1, -1)
          .reverse()
          .map(([x, y, z]) => [-x, y, z]),
      )
      const triangles = T.ShapeUtils.triangulateShape(
        perimeter.map(([x, y]) => new T.Vector2(x, y)),
        [],
      )
      const cap = new T.BufferGeometry()
      const xyz = triangles.flatMap((ids) =>
        (section === sections[0] ? ids.reverse() : ids).flatMap((index) => perimeter[index]),
      )
      cap.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
      cap.computeVertexNormals()
      piece(cap, 0x211f29)
    }
  }
  // The polished upper rim shares the same stations as the metal strip.
  function seam(side, from, to, edge, radius) {
    const path = sections.slice(from, to).map((row) => {
      const [x, y, z] = row[edge]
      return new T.Vector3((x + 0.18) * side, y, z)
    })
    return new T.TubeGeometry(new T.CatmullRomCurve3(path), path.length * 3, radius, 6)
  }
  return { point, bands, seam, lacquer, project }
}

// A single planar projection keeps the stripes continuous across separate
// bevels on both sides. The upper half has a satin sheen, the lower half
// alternates wide satin ribs and fine, cool glints within the violet paint.
const span = 512
const height = 352
const left = -368
const bottom = -261

function project(geometry) {
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getZ(i) - left) / span, (position.getY(i) - bottom) / height)
  }
}

function lacquer() {
  const pixels = new Uint8Array(span * height * 4)
  const { smoothstep, clamp } = T.MathUtils
  const bell = (t) => Math.exp(-t * t)
  let seed = 539
  for (let j = 0; j < height; j++) {
    const y = j + bottom
    for (let i = 0; i < span; i++) {
      const z = i + left
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      const satin =
        0.88 +
        0.078 * bell((z + 163 - y * 0.86) / 75) +
        0.032 * bell((z + 192 - y * 0.9) / 13) -
        0.09 * bell((z + 51 - y) / 22)
      const weight = (1 - smoothstep(y, -89, -60)) * smoothstep(z, -47, -19)
      const phase = (y + 0.042 * z - 0.00065 * (z - 30) ** 2) / 32
      const t = phase - Math.floor(phase)
      const rib = 0.53 + 0.38 * bell((t - 0.43) / 0.22) + 0.07 * bell((t - 0.38) / 0.065)
      const sheen = 0.82 + 0.19 * bell((z + 12 + 0.37 * y) / 37)
      const noise = 0.03 * (seed / 4294967296 - 0.5)
      const level = clamp(satin * (1 - weight) + rib * sheen * weight + noise, 0, 1)
      const a = 4 * (j * span + i)
      pixels[a] = 255 * level
      pixels[a + 1] = 255 * level
      pixels[a + 2] = Math.min(255, 255 * level + 0.8 + 11 * weight)
      pixels[a + 3] = 255
    }
  }
  // The texture modulates linear vertex colours, so no sRGB conversion.
  const map = new T.DataTexture(pixels, span, height)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
