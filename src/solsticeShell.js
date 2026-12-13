import * as T from 'three'

// Sweep the two halves of the shell from the same stations. A shared edge
// keeps the enamel, the two gold bands and the fluted recess in contact.
// Within a strip the normals blend lengthwise; at a ridge they split.
export function solsticeShell() {
  // Depth, half width, low/high pearl edges, roof, low edge.
  const stations = [
    [-350, 28, 4, 26, 38, -14],
    [-343, 33, 4, 34, 44, -18],
    [-332, 38, 2, 38, 49, -22],
    [-303, 44, -2, 42, 52, -31],
    [-270, 48, -5, 43, 53, -39],
    [-240, 50, -7, 41, 52, -44],
    [-212, 51, -8, 39, 51, -47],
    [-185, 52, -9, 37, 49, -50],
    [-163, 53, -10, 36, 44, -52],
    [-136, 55, -8, 36, 39, -54],
    [-107, 56, -3, 37, 36, -56],
    [-80, 56, 4, 38, 37, -57],
    [-49, 55, 14, 40, 43, -56],
    [-20, 54, 24, 43, 54, -55],
    [4, 53, 31, 47, 57, -56],
    [29, 51, 38, 49, 57, -57],
    [50, 48, 42, 50, 54, -58],
    [68, 46, 42, 46, 49, -56],
    [78, 44, 39, 41, 44, -51],
  ]
  const sections = stations.map(([z, w, low, high, roof, base]) => {
    const mid = low + (high - low) * 0.54
    const recess = low - 9
    const valley = base + (recess - base) * 0.45
    const raised = Math.exp(-(((z + 105) / 78) ** 2))
    return [
      [0, roof],
      [w * 0.36, roof - 0.6],
      [w * 0.46, roof + 1 + raised * 7],
      [w * 0.51, high + 14],
      [w * 0.64, high + 12],
      [w * 0.84, high + 8],
      [w * 0.88, high + 2],
      [w * 0.92, high],
      [w * 0.98, high - (high - low) * 0.14],
      [w, mid],
      [w * 0.99, low + (high - low) * 0.12],
      [w * 0.96, low],
      [w, low - 2],
      [w * 0.99, low - 6],
      [w * 0.91, recess],
      [w * 0.86, recess - 1],
      [w * 0.89, valley],
      [w * 0.78, base + 5],
      [w * 0.51, base],
      [0, base - 2],
    ].map(([x, y]) => [x, y, z])
  })
  const metal = new Map([
    [3, 0xfff3dc],
    [4, 0xe5bd86],
    [5, 0xfff6dd],
    [11, 0xfffff6],
    [12, 0xfddda5],
    [13, 0xab6938],
  ])
  const paint = [
    0x201d33, 0x53476b, 0x16162a, 0, 0, 0, 0x4d485b, 0xbdc1d6, 0xe6e6ee, 0xd9dae2, 0xa2a8ba, 0, 0, 0,
    0x131326, 0x292939, 0x151721, 0x373646, 0x231e32,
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
      const opposite = section
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y])
      const contour = section.concat(opposite).map(([x, y]) => new T.Vector2(x, y))
      const cap = new T.ShapeGeometry(new T.Shape(contour))
      piece(cap, 0x21192f, 0, 0, section[0][2], 0, section === sections[0] ? Math.PI : 0)
    }
  }
  // A narrow seam in the pearl follows its fall toward the lower edge.
  function seam(side, from, to, edge, radius) {
    const path = sections.slice(from, to).map((row) => {
      const [x, y, z] = row[edge]
      return new T.Vector3((x + 0.18) * side, y, z)
    })
    return new T.TubeGeometry(new T.CatmullRomCurve3(path), path.length * 3, radius, 6)
  }
  return { bands, seam, lacquer, project }
}

// A single planar projection keeps the stripes continuous across separate
// bevels on both sides. The upper half has a satin sheen, the lower half
// alternates wide satin ribs and fine, cool glints within the violet paint.
const span = 512
const height = 320
const left = -368
const bottom = -248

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
        0.62 +
        0.18 * bell((z + 196 - y * 0.86) / 75) +
        0.064 * bell((z + 192 - y * 0.9) / 13) -
        0.08 * bell((z + 51 - y) / 22)
      const weight = (1 - smoothstep(y, -89, -60)) * smoothstep(z, -7, 14)
      const phase = (y + 0.34 * z + 0.0018 * (z - 50) ** 2) / 23
      const t = phase - Math.floor(phase)
      const rib = 0.52 + 0.34 * bell((t - 0.45) / 0.18) + 0.115 * bell((t - 0.31) / 0.048)
      const sheen = 0.88 + 0.22 * bell((z - 20 + 0.14 * y) / 16)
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
