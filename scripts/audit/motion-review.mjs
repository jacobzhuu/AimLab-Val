// Embed the production renderer and local art so the review works from file://.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { byId } from '../../src/gameplay/arsenal.js'
import { presentationIds, recordings, phases } from '../../src/assets/first-person/catalog.js'

const [{ output }] = await build({
  configFile: false,
  build: {
    write: false, target: 'es2020', assetsInlineLimit: Infinity,
    lib: { entry: 'scripts/audit/motion-review.js', formats: ['iife'], name: 'MotionReview' },
  },
})
if (output.length !== 1 || output[0].type !== 'chunk') throw Error('预览存在未打包的外部依赖')
const html = readFileSync('scripts/audit/motion-review.html', 'utf8')
const js = output[0].code.replaceAll('</script>', '<\\/script>')
const license = readFileSync('node_modules/three/LICENSE', 'utf8')
const target = resolve('../media/第一人称动作预览.html')
mkdirSync(resolve('../media'), { recursive: true })
writeFileSync(target, html.replace('<!-- bundle -->', () =>
  '<script type="text/plain">' + license + '</script><script>' + js + '</script>'))
console.log(target)

const rows = [['购买顺序','分类','名称','ID','动作','实机素材状态','视频来源','开始秒','结束秒（不含）','原始宽度','原始高度','原始帧率','播放格式']]
for (const [index, id] of presentationIds.entries()) {
  const item = byId[id]
  for (const phase of phases) {
    const clip = recordings[id][phase]
    rows.push([index + 1, item.category === 'rifle' ? '步枪' : item.categoryText, item.name, id, phase,
      clip ? '已收录' : '缺少可用的默认外观素材',
      clip?.source, clip?.start, clip?.end, clip?.width, clip?.height, clip?.fps, clip?.ext])
  }
}
const statusFile = resolve('../media/第一人称素材核验.csv')
const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"'
writeFileSync(statusFile, '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n')
console.log(statusFile)
