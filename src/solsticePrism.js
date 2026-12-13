import * as T from 'three'

// Twisted rings create the long facets of the removable jewel. Its origin
// stays on the handoff anchor. The two tips close onto a single vertex each.
export function cutSolsticePrism(piece) {
  const sections = [
    // length, radius, height of center, rotation
    [-114, 0, 0, 0],
    [-76, 9, 1, -0.11],
    [-57, 14, 3, -0.04],
    [-39, 20, 2, 0.025],
    [32, 21, 2, -0.03],
    [54, 15, 3, 0.04],
    [76, 9, 1, 0.11],
    [114, 0, 0, 0],
  ]
  const colors = [0x583ed5, 0xb9beff, 0x381cb0, 0x8970ff, 0x241247, 0x4721a9, 0x331178, 0x7353fe]
  const rings = sections.map(([z, r, y, turn]) =>
    colors.map((_, i) => {
      const angle = ((i + 0.5) * Math.PI) / 4 + turn
      return [r * Math.cos(angle), y + 0.78 * r * Math.sin(angle), z]
    }),
  )
  // Batch by tint, retaining flat normals for independent specular glints.
  const faces = colors.map(() => [])
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1],
      b = rings[i]
    for (let j = 0; j < colors.length; j++) {
      const k = (j + 1) % colors.length
      if (i > 1) faces[i === 4 ? j : (i + j) % colors.length].push(...a[j], ...a[k], ...b[j])
      if (i < rings.length - 1)
        faces[i === 4 ? j : (i + k + 2) % colors.length].push(...a[k], ...b[k], ...b[j])
    }
  }
  faces.forEach((vertices, i) => {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.computeVertexNormals()
    piece(geo, colors[i])
  })
}

// A thin core glows through the upper ridges. It fades toward the tips
// and the facet normals break up its reflection along the twisted cut.
export function polishSolsticePrism(mesh) {
  const { position, normal, color } = mesh.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const ridge = Math.exp(-((x / 13) ** 2 + (z / 90) ** 2))
    const glint = ridge * Math.max(0, y / 18) * (0.32 + 0.82 * Math.max(0, normal.getY(i)))
    const shade = 0.63 + 0.24 * Math.sin(z * 0.08 + x * 0.11)
    color.setXYZ(
      i,
      color.getX(i) * shade + 0.83 * glint,
      color.getY(i) * shade + 0.91 * glint,
      color.getZ(i) * shade + 1.25 * glint,
    )
  }
}

export function setSolsticePrism(piece, box) {
  // Angular end bands share the prism's octagonal cross section.
  for (const sign of [-1, 1]) {
    const band = (radius, tube, z, tint) => {
      const ring = new T.TorusGeometry(radius, tube, 4, 8).rotateZ(Math.PI / 8).scale(1, 0.81, 1)
      piece(ring, tint, 0, 2, z * sign)
    }
    band(18, 2.0, 46, 0xffefbe)
    band(16, 4.8, 51, 0xbd7732)
    band(14, 3.6, 58, 0x302138)
    band(13, 2.2, 64, 0xffcd6b)
    for (const side of [-1, 1]) {
      const point = new T.OctahedronGeometry(1).scale(5, 9, 28)
      piece(point, 0xd5a545, side * 17, 3, sign * 51, 0, -0.22 * side * sign)
      box(0xffefc9, side * 17, 8, sign * 49, 3, 3, 20, 1, 0, -0.22 * side * sign)
    }
  }
}
