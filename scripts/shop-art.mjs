// Offline atlas import. Usage: node scripts/shop-art.mjs [supplied 900x506 WebP]
// Only the isolated sprites ship with the app. Requires libwebp (dwebp, cwebp).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file = process.argv[2] ?? fileURLToPath(new URL('../../media/参考素材/购买界面.webp', import.meta.url))
const checksum = '9ca26332e872b960ffff813050fee9f32e430b24a7f67d71bce304516be4c043'
if (createHash('sha256').update(readFileSync(file)).digest('hex') !== checksum)
  throw Error('Expected the original 900×506 shop reference WebP')
const source = execFileSync('dwebp', ['-quiet', file, '-ppm', '-o', '-'], { maxBuffer: 2e6 }).subarray(
  -900 * 506 * 3,
)
const out = new URL('../src/art/shop/', import.meta.url)

// Bounds in the supplied frame, right and bottom exclusive. Some price labels
// extend into the lower right of a sprite rectangle. Never sample that corner.
const profiles = {
  classic: [218, 75, 247, 96, 237, 92],
  shorty: [209, 124, 256, 141, 245, 139],
  frenzy: [219, 169, 246, 190, 245, 186],
  ghost: [209, 217, 256, 235, 245, 233],
  bandit: [216, 262, 249, 283, 244, 280],
  sheriff: [214, 310, 251, 330, 244, 327],
  stinger: [295, 86, 372, 118],
  spectre: [295, 160, 372, 189],
  bucky: [295, 247, 372, 264],
  judge: [295, 304, 372, 330],
  bulldog: [406, 80, 493, 109, 481, 102],
  guardian: [405, 140, 493, 161, 481, 158],
  warden: [400, 192, 498, 222, 481, 215],
  phantom: [405, 252, 493, 275, 481, 271],
  vandal: [405, 306, 493, 334, 481, 327],
  marshal: [526, 82, 605, 99, 595, 93],
  outlaw: [526, 129, 605, 148, 591, 141],
  operator: [526, 177, 605, 196, 591, 189],
  ares: [526, 246, 605, 265],
  odin: [526, 305, 605, 330, 591, 327],
}
const symbols = {
  light: [645, 89, 691, 138],
  regen: [643, 183, 693, 232],
  heavy: [645, 279, 691, 323],
  drift: [245, 399, 275, 429],
  cloud: [369, 394, 403, 433],
  lift: [496, 394, 528, 433],
  gust: [618, 397, 658, 431],
  body: [757, 253, 782, 301],
  shield: [62, 72, 86, 97],
}

const clamp = (x) => Math.max(0, Math.min(1, x))
function value(x, y) {
  const i = 3 * (x + 900 * y)
  return source[i] * 0.3 + source[i + 1] * 0.6 + source[i + 2] * 0.1
}

// Estimate the local matte above/below each column. Recover neutral luminance
// even for sprites composited on the green owned and preview backgrounds.
function samples(id, [left, top, right, bottom, priceX = right, priceY = bottom]) {
  const field = new Float32Array((right - left) * (bottom - top))
  const white = id in profiles ? 171 : id === 'body' ? 250 : 210
  const range = { classic: 89, warden: 54, shield: 110 }[id]
  for (let x = left + 1; x < right - 1; x++) {
    const edge = (y) => [value(x - 1, y), value(x, y), value(x + 1, y)].sort((a, b) => a - b)[1]
    const first = edge(top)
    const last = x < priceX ? edge(bottom - 1) : first
    for (let y = top + 1; y < bottom - 1; y++) {
      if (x >= priceX && y >= priceY) continue
      const bg = first + ((last - first) * (y - top)) / (bottom - 1 - top)
      const signal = (value(x, y) - bg) / (range ?? white - bg)
      field[(y - top) * (right - left) + x - left] = signal > 0.13 ? signal : 0
    }
  }
  return { field, white }
}

// Reconstruct coverage before encoding alpha. Oversampling the mask gives the
// browser smooth, fractional edges at different display scales and pixel ratios.
function cubic(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
function sprite(id, bounds) {
  const { field, white } = samples(id, bounds)
  const w = bounds[2] - bounds[0],
    h = bounds[3] - bounds[1]
  const scale = Math.ceil((id in profiles ? (w < 50 ? 448 : 800) : 256) / w)
  const width = w * scale,
    height = h * scale
  const rows = new Float32Array(width * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / scale - 0.5
      const i = Math.floor(u)
      const at = (j) => (j < 0 || j >= w ? 0 : field[y * w + j])
      rows[y * width + x] = cubic(at(i - 1), at(i), at(i + 1), at(i + 2), u - i)
    }
  }
  const pixels = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / scale - 0.5
    const j = Math.floor(v)
    for (let x = 0; x < width; x++) {
      const at = (k) => rows[k * width + x] ?? 0
      const s = cubic(at(j - 1), at(j), at(j + 1), at(j + 2), v - j)
      const a = clamp((s - 0.19) / 0.58)
      // The selected cell has much less luminance contrast than a grey cell.
      const tone = id === 'warden' ? 175 + (s - 1) * 66 * a : white + (s - 1) * 105 * a
      const offset = (y * width + x) * 4
      pixels.fill(Math.min(255, Math.round(tone)), offset, offset + 3)
      pixels[offset + 3] = Math.round(a * 255)
    }
  }
  const header = Buffer.from(
    `P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`,
  )
  return execFileSync('cwebp', ['-quiet', '-m', '6', '-q', '94', '-o', '-', '--', '-'], {
    input: Buffer.concat([header, pixels]),
  })
}
for (const [id, bounds] of Object.entries({ ...profiles, ...symbols })) {
  writeFileSync(new URL(id + '.webp', out), sprite(id, bounds))
}
// Portrait inside the player strip. Its edges fade into the live panel in CSS.
execFileSync('cwebp', [
  '-quiet',
  '-crop',
  '14',
  '58',
  '42',
  '43',
  '-lossless',
  file,
  '-o',
  fileURLToPath(new URL('portrait.webp', out)),
])
