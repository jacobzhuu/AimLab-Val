// Run after opening the URL from node scripts/audit/render.mjs with ?stills before its hash.
// node scripts/audit/materials.mjs /path/to/stills [output.html]
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const media = fileURLToPath(new URL('../../../media/', import.meta.url))
const [directory, destination = join(media, '材质对照.html')] = process.argv.slice(2)
if (!directory || extname(destination) !== '.html')
  throw Error('用法  node scripts/audit/materials.mjs 截图目录 [输出文件.html]')

// Index frames at decode time rather than seeking to rounded playback timestamps.
function still(source, index) {
  return execFileSync('ffmpeg', [
    '-v', 'error', '-i', join(media, source), '-vf', 'select=eq(n\\,' + index + ')',
    '-frames:v', '1', '-c:v', 'mjpeg', '-q:v', '2', '-f', 'image2pipe', '-',
  ], { maxBuffer: 5 * 1024 * 1024 })
}

function jpeg(data) {
  if (data.length < 4 || data.readUInt16BE(0) !== 0xffd8 || data.readUInt16BE(data.length - 2) !== 0xffd9)
    throw Error('缺少完整的 JPEG 帧')
  return 'data:image/jpeg;base64,' + data.toString('base64')
}

const gaia = ['盖亚的复仇', 'Gaia-Vandal', 60]
const prime = ['紫阙金琅', 'Prime-Classic', 30]
const shots = [
  [gaia, '待机', 90, 1020, 88, 83, '比较白色表面从亮部到阴影的过渡。'],
  [gaia, '检视', 700, 1080, 50, 71, '观察木纹的疏密、红晶的亮度和边缘。'],
  [gaia, '翻面', 788, 1173, 51, 47, '观察晶体内的色阶和白色纹路的暗部。'],
  [prime, '检视', 138, 1540, 86, 75, '比较紫色表面的明暗层次以及金色包边的反光。'],
  [prime, '翻面', 186, 1636, 64, 75, '观察珠白表面的高光和紫色晶体的亮度。'],
].map(([[name, source, fps], pose, ref, frame, x, y, note]) => ({
  name, pose, ref, fps, frame, x, y, note,
  images: [
    jpeg(still('参考素材/Riot-References/' + source + '.mp4', ref)),
    jpeg(still('历史预览/IndoorRange-v14-Preview.mp4', frame)),
    jpeg(readFileSync(join(directory, 'still-' + frame + '.jpg'))),
  ],
}))

const template = readFileSync(new URL('materials.html', import.meta.url), 'utf8')
writeFileSync(destination, template.replace('__SHOTS__', JSON.stringify(shots)))
console.log(resolve(destination))
