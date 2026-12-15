// Regenerate with "node scripts/shop-art.mjs" (requires libwebp's cwebp).
// Rasterise the resting meshes offline, so opening B never needs a second
// WebGL context or construction of the unselected first-person models.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Box3, Matrix4, Vector3 } from 'three'
import { weapons } from '../src/gameplay/arsenal.js'
import { createGraphite } from '../src/viewmodel/graphite.js'
import { buildPart } from '../src/viewmodel/viewmodel.js'

const out = new URL('../src/art/shop/', import.meta.url)
const samples = 3
const clamp = (v) => Math.max(0, Math.min(1, v))

// Almost square to the side, with a sliver of the upper surface visible.
const view = new Matrix4().makeRotationX(-0.125).multiply(new Matrix4().makeRotationY(-Math.PI / 2 - 0.045))

function render(model, compact) {
  const bounds = new Box3()
  model.updateMatrixWorld()
  const parts = model.children.map((mesh) => {
    const part = mesh.geometry.clone().applyMatrix4(view.clone().multiply(mesh.matrixWorld))
    part.computeBoundingBox()
    bounds.union(part.boundingBox)
    return part
  })
  const size = bounds.getSize(new Vector3())
  const scale = Math.min((compact ? 610 : 896) / size.x, 338 / size.y)
  const width = Math.ceil(size.x * scale) + 6
  const height = Math.ceil(size.y * scale) + 6
  const stride = width * samples
  const depth = new Float32Array(stride * height * samples).fill(-Infinity)
  const rgb = new Float32Array(depth.length * 3)
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    normal = new Vector3()
  const read = (attr, i, u, v) => (1 - u - v) * attr[i] + u * attr[i + 3] + v * attr[i + 6]

  // Barycentric interpolation in an orthographic view. All opaque surfaces,
  // including the individual insets, share a single depth buffer.
  for (const part of parts) {
    const { position, normal: n, color } = part.attributes
    if (part.index) throw Error('Expected a non-indexed geometry')
    const project = (p, i) => {
      p.fromBufferAttribute(position, i)
      p.x = ((p.x - bounds.min.x) * scale + 3) * samples - 0.5
      p.y = ((bounds.max.y - p.y) * scale + 3) * samples - 0.5
      p.z *= scale * samples
    }
    for (let i = 0; i < position.count; i += 3) {
      project(a, i)
      project(b, i + 1)
      project(c, i + 2)
      const x0 = Math.ceil(Math.min(a.x, b.x, c.x)),
        x1 = Math.floor(Math.max(a.x, b.x, c.x))
      const y0 = Math.ceil(Math.min(a.y, b.y, c.y)),
        y1 = Math.floor(Math.max(a.y, b.y, c.y))
      b.sub(a)
      c.sub(a)
      const area = b.x * c.y - c.x * b.y
      if (area > -1e-8) continue
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((x - a.x) * c.y - (y - a.y) * c.x) / area
          const v = ((y - a.y) * b.x - (x - a.x) * b.y) / area
          if (u < 0 || v < 0 || u + v > 1) continue
          const pixel = y * stride + x
          const z = a.z + u * b.z + v * c.z
          if (z <= depth[pixel]) continue
          depth[pixel] = z
          const k = i * 3
          normal.set(read(n.array, k, u, v), read(n.array, k + 1, u, v), read(n.array, k + 2, u, v)).normalize()
          // Cool softbox overhead and a narrow metallic reflection
          // on the chamfers. Open the shadows to stay legible on dark tiles.
          const { x: nx, y: ny, z: nz } = normal
          const light = clamp(0.81 * ny - 0.35 * nx + 0.47 * nz)
          const gloss = Math.exp(-((ny - 0.32 + 0.09 * nx) ** 2) * 78)
          const edge = (1 - Math.max(0, nz)) ** 3
          const stripe = Math.cos((9 * (x + 0.4 * y)) / stride + 0.4 * nx)
          const diffuse = 2.7 + 5.4 * light + 1.65 * (1 - y / (height * samples)) + 1.05 * stripe
          const shine = 0.24 * gloss + 0.39 * edge * (0.28 + 0.72 * light) + 0.07 * light ** 4
          for (let j = 0; j < 3; j++) {
            const coat = read(color.array, k + j, u, v)
            rgb[pixel * 3 + j] = (coat * diffuse + shine) * (0.93 + j * 0.07)
          }
        }
      }
    }
  }
  // Accumulate covered samples only, preserving straight alpha at the edges.
  const pixels = Buffer.alloc(width * height * 4)
  const offsets = [1, -1, stride, -stride, 1 + stride, 1 - stride, -1 + stride, -1 - stride]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let count = 0
      const total = [0, 0, 0]
      for (let dy = 0; dy < samples; dy++) {
        for (let dx = 0; dx < samples; dx++) {
          const i = (y * samples + dy) * stride + x * samples + dx
          if (!Number.isFinite(depth[i])) continue
          count++
          let shadow = 0,
            rim = 0
          for (const step of offsets) {
            const delta = (depth[i + step * samples] - depth[i]) / samples
            shadow += clamp((delta - 1) * 0.45)
            rim += clamp((-delta - 1) * 0.3)
          }
          for (let j = 0; j < 3; j++) total[j] += rgb[i * 3 + j] * (1 - 0.105 * shadow) + rim * 0.039
        }
      }
      if (!count) continue
      const offset = (y * width + x) * 4
      for (let j = 0; j < 3; j++) pixels[offset + j] = Math.round(255 * clamp(total[j] / count) ** (1 / 2.2))
      pixels[offset + 3] = Math.round((255 * count) / (samples * samples))
    }
  }
  const header = Buffer.from(
    `P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`,
  )
  return execFileSync('cwebp', ['-quiet', '-m', '6', '-q', '91', '-sharp_yuv', '-o', '-', '--', '-'], {
    input: Buffer.concat([header, pixels]),
  })
}

mkdirSync(out, { recursive: true })
const graphite = createGraphite(buildPart)
for (const { id, slot } of weapons) {
  const image = render(graphite(id, slot).rest, slot === 2)
  writeFileSync(new URL(id + '.webp', out), image)
  console.log(id, image.length)
}
