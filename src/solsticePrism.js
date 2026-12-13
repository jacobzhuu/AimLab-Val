import * as T from 'three'

// Twisted rings create the long facets of the removable jewel. Its origin
// stays on the handoff anchor. The two tips close onto a single vertex each.
export function cutSolsticePrism(piece) {
  const sections = [
    // length, radius, height of center, rotation
    [-114, 0, 0, 0],
    [-76, 9, 1, -0.11],
    [-53, 16, 3, 0.08],
    [-21, 22, 5, -0.19],
    [12, 24, 5, 0.16],
    [49, 17, 3, -0.12],
    [76, 9, 1, 0.11],
    [114, 0, 0, 0],
  ]
  const colors = [0x6434c2, 0x9871ff, 0x48219a, 0xaba2fb, 0x321465, 0x622cc3, 0x431386, 0x8053fa]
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
      if (i > 1) faces[(i + j) % colors.length].push(...a[j], ...a[k], ...b[j])
      if (i < rings.length - 1) faces[(i + k + 2) % colors.length].push(...a[k], ...b[k], ...b[j])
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
    const ridge = Math.exp(-((x / 10) ** 2 + (z / 68) ** 2))
    const glint = ridge * Math.max(0, y / 22) * (0.45 + 0.68 * Math.max(0, normal.getY(i)))
    const shade = 0.74 + 0.24 * Math.sin(z * 0.08 + x * 0.11)
    color.setXYZ(
      i,
      color.getX(i) * shade + 0.64 * glint,
      color.getY(i) * shade + 0.7 * glint,
      color.getZ(i) * shade + 1.25 * glint,
    )
  }
}

export function setSolsticePrism(piece, box) {
  // Nested ferrules follow the taper of the crystal instead of projecting
  // flat rectangular caps above the body.
  for (const sign of [-1, 1]) {
    const band = (radius, tube, z, tint) => {
      const ring = new T.TorusGeometry(radius, tube, 8, 24).scale(1, 0.81, 1)
      piece(ring, tint, 0, 2, z * sign)
    }
    band(16, 2.1, 53, 0xffebad)
    band(14, 3.8, 59, 0x8e4b29)
    band(13.5, 2.6, 64, 0xffc245)
    band(10.7, 2.3, 72, 0xffe592)
    for (const side of [-1, 1]) {
      box(0xe7a347, side * 13, 4, sign * 62, 6, 9, 27, 2.8, 0, -0.26 * side * sign)
      box(0xffedbc, side * 15, 7, sign * 58, 3, 4, 19, 1.4, 0, -0.26 * side * sign)
    }
  }
}
