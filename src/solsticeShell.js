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
      [w * 0.54, high + 12],
      [w * 0.65, high + 11],
      [w * 0.8, high + 7],
      [w * 0.88, high + 2],
      [w * 0.92, high],
      [w * 0.98, high - (high - low) * 0.14],
      [w, mid],
      [w * 0.99, low + (high - low) * 0.12],
      [w * 0.96, low],
      [w, low - 2],
      [w * 0.99, low - 5],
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
    0x201d33, 0x53476b, 0x16162a, 0, 0, 0, 0x4d485b, 0xd7dcf1, 0xfffcf8, 0xf4f3fb, 0xb0acbd, 0, 0, 0,
    0x191629, 0x302842, 0x191628, 0x403552, 0x221d37,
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
  return { bands, seam }
}
