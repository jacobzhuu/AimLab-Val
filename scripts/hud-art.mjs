// Atlas for the live HUD and F2. Only the face and four icon masks come from
// the supplied 2560×1440 clip. All status indicators and keys stay dynamic.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file = process.argv[2] ?? fileURLToPath(new URL('../../media/参考素材/靶场视频.mp4', import.meta.url))
const hash = createHash('sha256').update(readFileSync(file)).digest('hex')
if (hash !== 'e7290056ee95466883c9d898d3115e4bbcc5a34cbfb9bab6bf2753d0ca21b107')
  throw Error('Expected the supplied 2560×1440 range clip')
const frame = execFileSync('ffmpeg', [
  '-v', 'error', '-ss', '1', '-i', file, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-',
], { maxBuffer: 12e6 })
if (frame.length !== 2560 * 1440 * 3) throw Error('Unexpected frame size')
function atlas(name, width, height, pixel) {
  const bytes = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [u, v, mask] = pixel(x, y)
    const src = (v * 2560 + u) * 3
    const dst = (y * width + x) * 4
    if (mask) {
      // The first second has a black background. Remove the compression floor.
      bytes.fill(255, dst, dst + 3)
      const coverage = (frame[src] + 2 * frame[src + 1] + frame[src + 2]) / 4
      bytes[dst + 3] = Math.max(0, Math.min(255, Math.round((coverage - 12) * 255 / 229)))
    } else {
      frame.copy(bytes, dst, src, src + 3)
      bytes[dst + 3] = 255
    }
  }
  const header = Buffer.from(`P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`)
  const data = execFileSync('cwebp', ['-quiet', '-lossless', '-o', '-', '--', '-'], {input: Buffer.concat([header, bytes])})
  writeFileSync(new URL('../src/art/' + name + '.webp', import.meta.url), data)
}
const centers = [1053, 1204, 1355, 1505]
atlas('ability-strip', 4 * 64, 64, (x, y) => [centers[x >> 6] + (x % 64) - 32, 1307 + y, true])
atlas('range-portrait', 52, 52, (x, y) => [944 + x, 40 + y])
