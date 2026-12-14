// Usage: node scripts/audit/appearance.mjs BEFORE_DIR AFTER_DIR [draw-frame] [output.html]
// Both directories contain still-*.jpg from scripts/audit/looks.html. The draw frame
// is the capture number (100 + elapsed ticks at 60 Hz).
import { readFileSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sheets } from '../../src/ui/catalog.js'

const media = fileURLToPath(new URL('../../../media/', import.meta.url))
const [before, after, frame = '117', output = join(media, '外观对照.html')] = process.argv.slice(2)
const spin = Number(frame)
if (!before || !after || !Number.isInteger(spin) || spin < 109 || spin > 126 || extname(output) !== '.html')
  throw new Error('用法  node scripts/audit/appearance.mjs 旧截图目录 新截图目录 [切出帧号 109–126] [输出文件.html]')

const images = []
const index = new Map()
function embed(path) {
  if (index.has(path)) return index.get(path)
  const bytes = readFileSync(path)
  const webp = extname(path) === '.webp'
  const valid = webp
    ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
    : bytes.length > 4 && bytes.readUInt16BE(0) === 0xffd8 && bytes.readUInt16BE(bytes.length - 2) === 0xffd9
  if (!valid) throw new Error('请检查图片文件 ' + path)
  const id = images.push('data:image/' + (webp ? 'webp' : 'jpeg') + ';base64,' + bytes.toString('base64')) - 1
  index.set(path, id)
  return id
}

function capture(directory, key) {
  return embed(join(directory, 'still-' + String(key).padStart(4, '0') + '.jpg'))
}

// Keep the original pixels. The viewer uses CSS to focus on these rectangles.
// In gameplay each side uses the same fraction of the full frame. In B the
// reference rectangle is already the entire preview exported by the menu.
const items = [
  [0, '手持', 1, [600, 337.5, 600, 337.5], '对照白色枝纹的走向、红晶的面积和整体在画面中的位置。'],
  [0, 'B 菜单 · 斜视', 23, sheets.angle, '观察分叉末端的卷曲和镂空。改动前仅有一张预览，两个角度共用同一张旧图。'],
  [0, 'B 菜单 · 侧视', 20, sheets.grove, '沿水平轮廓比较整套外观的长宽比例、红晶和树枝之间的留白。'],
  [1, '手持', 4, [976, 540, 800, 450], '观察白色表面、金色包边和三角形发光区域。'],
  [1, 'B 菜单 · 侧视', 21, sheets.prism, '比较金色轮廓、紫色渐变和底部的浅蓝色三角。'],
  [2, '手持', 6, [346, 360, 1280, 720], '比较左右双刃的朝向、冷色光边和两侧垂下的链条。'],
  [2, 'B 菜单 · 双刃', 22, sheets.tide, '观察两枚尖角的方向、棕色缠带与重叠的银色链环。'],
  [2, '旋转切出', spin, [0, 132, 1600, 768], '观察交叉切出时的蓝色弧光和双刃位置。参考图未标注时间，两侧旋转相位可能不同。'],
].map(([group, title, key, focus, note], i) => ({
  group, title, focus, note, key,
  menu: key >= 20 && key <= 23,
  sourceWidth: [1200, 1024, 1858, 1920, 1509, 1920, 800, 1600][i],
  reference: embed(join(media, '参考素材', '外观参考', 'image(' + [1, 2, 3, 4, 5, 7, 8, 9][i] + ').webp')),
  before: capture(before, key === 23 ? 20 : key),
  after: capture(after, key),
}))

const template = readFileSync(new URL('appearance.html', import.meta.url), 'utf8')
const data = JSON.stringify({ images, items })
writeFileSync(output, template.replace('__GALLERY__', () => data))
console.log(resolve(output))
