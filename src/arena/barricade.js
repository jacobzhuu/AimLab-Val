import { tagCover } from '../gameplay/cover.js'
import * as T from 'three'

const { sin, cos, PI } = Math

// A neutral canvas weave shared by the sacks, worn metal and tarpaulins.
function canvasMap(random) {
  const image = document.createElement('canvas')
  image.width = image.height = 256
  const g = image.getContext('2d')
  g.fillStyle = '#f7f7f7'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 320; i++) {
    const x = random() * 256,
      y = random() * 256,
      r = 3 + random() * 24
    const stain = g.createRadialGradient(x, y, 0, x, y, r)
    stain.addColorStop(0, random() > 0.48 ? '#534c4623' : '#ffffff66')
    stain.addColorStop(1, '#ffffff00')
    g.fillStyle = stain
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  for (let i = 0; i < 256; i += 3) {
    g.fillStyle = '#46342826'
    g.fillRect(i, 0, 0.6, 256)
    g.fillRect(0, i, 256, 0.6)
  }
  for (let i = 0; i < 4300; i++) {
    g.fillStyle = random() > 0.5 ? '#76574426' : '#ffffff66'
    g.fillRect(random() * 256, random() * 256, 2.5, 1)
  }
  // Stitch line woven through the compressed burlap.
  for (let x = 4; x < 252; x += 8) {
    g.fillStyle = '#34292188'
    g.fillRect(x, 106, 6, 2)
    g.fillStyle = '#fff9d3b0'
    g.fillRect(x + 1, 105, 5, 1)
  }
  const texture = new T.CanvasTexture(image)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function createBarricade(scene) {
  let seed = 472
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const positions = [],
    normals = [],
    colors = [],
    texcoords = [],
    indices = [],
    cover = []
  const vertex = new T.Vector3(),
    normal = new T.Vector3(),
    tint = new T.Color()
  const matrix = new T.Matrix4(),
    rotation = new T.Quaternion(),
    normalMatrix = new T.Matrix3()
  const boxGeometry = new T.BoxGeometry()
  const tau = 2 * PI

  function append(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, w = 1, h = 1, d = 1) {
    const attr = geometry.attributes,
      start = positions.length / 3
    rotation.setFromEuler(new T.Euler(rx, ry, rz))
    matrix.compose(new T.Vector3(x, y, z), rotation, new T.Vector3(w, h, d))
    normalMatrix.getNormalMatrix(matrix)
    tint.set(color)
    for (let i = 0; i < attr.position.count; i++) {
      vertex.fromBufferAttribute(attr.position, i).applyMatrix4(matrix)
      normal.fromBufferAttribute(attr.normal, i).applyMatrix3(normalMatrix).normalize()
      positions.push(vertex.x, Math.max(vertex.y, 0), vertex.z)
      normals.push(normal.x, normal.y, normal.z)
      const shade = attr.occlusion?.getX(i) ?? 0.64 + 0.36 * Math.min(1, Math.max(0, vertex.y * 3.5))
      colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
      texcoords.push(attr.uv.getX(i), attr.uv.getY(i))
    }
    for (let i = 0; i < (geometry.index?.count ?? attr.position.count); i++) {
      indices.push(start + (geometry.index?.getX(i) ?? i))
    }
  }
  function box(x, y, z, w, h, d, color, ry = 0) {
    append(boxGeometry, color, x, y, z, 0, ry, 0, w, h, d)
  }
  function cloth(coords, uv, shade, faces) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('occlusion', new T.Float32BufferAttribute(shade, 1))
    g.setIndex(faces)
    g.computeVertexNormals()
    return g
  }

  // Compressed cross sections with pinched ends, a raised horizontal hem,
  // and a slight sag between supports. The lowest points are shaded at rest.
  function sack(x, y, z, w, h, d, exposed) {
    const coords = [],
      uv = [],
      shade = [],
      faces = []
    const phase = tau * random()
    const distant = Math.abs(x) > 5
    const slices = distant
      ? [-1, -0.91, -0.73, -0.31, 0.12, 0.55, 0.79, 0.93, 1]
      : [-1, -0.95, -0.85, -0.71, -0.54, -0.34, -0.13, 0.09, 0.3, 0.51, 0.69, 0.84, 0.95, 1]
    const ring = distant
      ? [0, 0.31, 1.02, PI * 0.5, 2.28, PI, 4.07, PI * 1.5, 5.38, tau - 0.31]
      : [0, 0.088, 0.48, 1.04, PI * 0.5, 2.07, 2.67, PI, 3.65, 4.22, PI * 1.5, 5.22, 5.79, tau - 0.088]
    const soft = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.78)
    const n = ring.length
    for (let i = 0; i < slices.length; i++) {
      const u = slices[i],
        end = Math.abs(u)
      for (let j = 0; j < n; j++) {
        const a = ring[j],
          v = soft(sin(a)),
          t = soft(cos(a))
        const wrinkle = 0.035 * sin(u * 15 + a * 1.8 + phase) * (0.45 + end)
        const seam = j === 0 ? 0.057 : 0
        const px = w * 0.5 * u * (0.956 + 0.044 * Math.abs(t) + 0.012 * sin(phase + 2 * a))
        const py =
          h *
          0.5 *
          (v * (1.05 - 0.15 * end ** 2 - 0.67 * end ** 10 + wrinkle) +
            0.075 * sin(4 * u + phase) +
            0.085 * end ** 2)
        const pz =
          d *
          0.5 *
          (t * (1 - 0.11 * end ** 4 - 0.042 * end ** 8 + wrinkle + seam) + 0.029 * sin(7 * u + phase))
        coords.push(px, py, pz)
        uv.push((1 + u) * 0.5, (1 + v * 0.83 + t * 0.17) * 0.5)
        const contact = 1 - 0.55 * Math.max(-v, 0) ** 2 - (exposed ? 0 : 0.31) * Math.max(v, 0) ** 3
        shade.push(
          (0.91 + 0.075 * sin(17 * u + phase + 2 * v) - 0.23 * end ** 5) * contact * (j === 0 ? 0.58 : 1),
        )
        if (i === 0) continue
        const prev = (i - 1) * n,
          a0 = prev + j,
          b = prev + ((j + 1) % n)
        faces.push(a0, a0 + n, b, b, a0 + n, b + n)
      }
    }
    const last = (slices.length - 1) * n
    for (let j = 1; j < n - 1; j++) faces.push(0, j, j + 1, last, last + j + 1, last + j)
    const bag = cloth(coords, uv, shade, faces)
    const browns = [0x92694b, 0x865e45, 0x886347, 0x755039, 0x966e51]
    const start = indices.length
    append(
      bag,
      browns[Math.floor(random() * browns.length)],
      x,
      y,
      z,
      (random() - 0.5) * 0.122,
      (random() - 0.5) * 0.41,
      (random() - 0.5) * 0.068,
    )
    tagCover(cover, start, indices.length - start, 'sack', matrix.scale(new T.Vector3(w, h, d)))
  }

  // Ribbed steel tool cases with recessed panels, lid lips and latches.
  function chest(x, z, w, h, d) {
    const front = z + d / 2,
      steel = 0x343537,
      edge = 0x4f4c4a,
      dark = 0x1c1d20
    box(x, h * 0.49, z, w - 0.035, h * 0.94, d - 0.035, steel)
    box(x, h - 0.079, z, w - 0.015, 0.034, d - 0.01, dark)
    box(x, h - 0.032, z, w, 0.064, d, edge)
    box(x, h + 0.008, z, w - 0.066, 0.017, d - 0.056, steel)
    box(x, h * 0.45, front - 0.011, w - 0.13, h * 0.55, 0.019, dark)
    box(x, h * 0.45, front, w - 0.17, h * 0.55 - 0.033, 0.016, 0x303033)
    for (const side of [-1, 1]) {
      const center = x + side * (w * 0.5 - 0.048)
      box(center, h * 0.44, z, 0.074, h * 0.87, d, edge)
      box(center, h * 0.087, z, 0.096, h * 0.165, d + 0.025, dark)
      box(x + side * w * 0.296, h - 0.08, front + 0.012, 0.068, 0.132, 0.037, 0x242327)
      box(x + side * w * 0.296, h - 0.065, front + 0.029, 0.048, 0.063, 0.019, 0x686460)
      box(x + side * w * 0.335, h + 0.019, z, 0.028, 0.017, d - 0.058, edge)
    }
    box(x, h * 0.5, front + 0.024, 0.179, 0.052, 0.028, dark)
    box(x, h * 0.54, front + 0.036, 0.17, 0.021, 0.028, edge)
  }
  function cable(path, r, color) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    append(new T.TubeGeometry(curve, Math.max(14, path.length * 4), r, 6, false), color)
  }
  function tarp(x, front, width, top, length) {
    const coords = [],
      uv = [],
      shade = [],
      faces = []
    for (let i = 0; i <= 18; i++) {
      const u = i / 18,
        fold = sin(u * 24) + 0.46 * cos(u * 40)
      const tear = i === 5 ? 0.22 : i === 6 ? 0.13 : i === 12 ? 0.14 : 0
      for (let j = 0; j < 7; j++) {
        const drop = Math.max(0, (j - 2) / 4)
        const px = x + (u - 0.5) * width + 0.032 * sin(6 * u) * drop
        const py =
          top + 0.034 - 0.013 * Math.abs(fold) - length * drop + (j === 6 ? tear + 0.063 * random() : 0)
        const pz = front + [-0.34, -0.17, -0.01, 0.053, 0.067, 0.084, 0.089][j] + 0.025 * fold
        coords.push(px, py, pz)
        shade.push(0.8 + 0.14 * fold - 0.32 * drop)
        uv.push(u, j / 6)
        const k = 7 * i + j
        if (i && j) faces.push(k - 8, k - 7, k, k, k - 1, k - 8)
      }
    }
    append(cloth(coords, uv, shade, faces), 0x4b5148)
  }

  for (const s of [-1, 1]) {
    // Each course overlaps the seams of the one below it.
    for (let row = 0; row < 4; row++) {
      const first = (s === 1 ? [2.92, 3.05, 2.88, 3.22] : [3.05, 3.22, 2.84, 2.73])[row]
      const widths = [0.88, 0.83, 0.93, 0.78, 0.92]
      let edge = first
      for (let j = 0; j < 7; j++) {
        if (row === 3 && j === 6) break
        const w = Math.min(8.37 - edge, widths[(j + row) % 5] + 0.045 * (random() - 0.5))
        if (w < 0.52) break
        const frontCase = j === 0 && s === 1
        const z = frontCase ? 8.771 : 8.969 + random() * 0.153
        const d = frontCase ? 0.342 : 0.588
        const y = 0.133 + 0.264 * row + random() * 0.056
        sack(s * (edge + w / 2), y, z, w, 0.326, d, row === 3)
        edge += w - 0.045
      }
    }
    const x = s * (s === -1 ? 2.63 : 3.575),
      height = s === -1 ? 0.498 : 0.37
    chest(x, s === -1 ? 8.76 : 9.142, s === -1 ? 0.643 : 1.285, height, 0.389)
    if (s === -1) {
      chest(-2.593, 9.099, 0.52, 0.182, 0.27)
      tarp(-2.849, 8.945, 0.182, height, 0.322)
      for (let k = 0; k < 3; k++) {
        const loop = Array.from({ length: 15 }, (_, i) => {
          const a = (i * tau) / 14 + 0.7 * k
          return [-2.826 + 0.293 * cos(a), 0.022 + k * 0.037 + 0.006 * sin(2 * a), 9.293 + 0.097 * sin(a)]
        })
        cable(loop, 0.021, 0x28221d)
      }
    }
    // The two runs bend away from the console into staggered piles.
    for (let j = 0; j < 5; j++) {
      for (let row = 0; row < 3; row++) {
        const x = 4.9 + j * 0.642 + random() * 0.28
        const z = 9.55 + (0.22 + random() * 0.17) * Math.sin(j * 0.8)
        sack(s * x, 0.135 + row * 0.27 + random() * 0.044, z, 0.84, 0.33, 0.64, row === 2)
      }
    }
    chest(s * 7.842, 9.097, 0.93, 0.61, 0.389)
    tarp(s * 7.74, 9.285, 0.58, 0.61, 0.49)
    const bend = s === 1 ? 0.54 : 0
    cable(
      [
        [s * (2.513 + bend), 0.027, 8.579],
        [s * (2.451 + bend), 0.034, 8.96],
        [s * (2.341 + bend), 0.02, 9.265],
        [s * (2.59 + bend), 0.019, 9.376],
        [s * (2.867 + bend), 0.024, 9.381],
        [s * 3.67, 0.03, 9.375],
        [s * 4.42, 0.018, 9.32],
        [s * 4.72, 0.016, 9.159],
        [s * 5.176, 0.016, 9.164],
      ],
      0.017,
      0x1f1c1c,
    )
    cable(
      [
        [s * 4.27, 0.021, 9.387],
        [s * 4.99, 0.019, 9.377],
        [s * 5.98, 0.014, 9.287],
        [s * 6.58, 0.04, 9.32],
        [s * 7.238, 0.071, 9.251],
        [s * 7.45, 0.23, 9.19],
      ],
      0.022,
      0x372c27,
    )
  }

  const geometry = new T.BufferGeometry()
  for (const [name, data, size] of [
    ['position', positions, 3],
    ['normal', normals, 3],
    ['color', colors, 3],
    ['uv', texcoords, 2],
  ]) {
    geometry.setAttribute(name, new T.Float32BufferAttribute(data, size))
  }
  geometry.setIndex(indices)
  geometry.userData.cover = cover
  const material = new T.MeshLambertMaterial({
    map: canvasMap(random),
    vertexColors: true,
    side: T.DoubleSide,
  })
  const barriers = new T.Mesh(geometry, material)
  barriers.name = 'Platform barricades'
  barriers.castShadow = barriers.receiveShadow = true
  scene.add(barriers)
  return barriers
}
