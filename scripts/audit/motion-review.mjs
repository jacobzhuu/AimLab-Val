// Keep the frame inspector portable. All playback data uses the game's
// production manifest. The sheet prefers lossless PNGs when available.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { appendAudio, appendFrames } from '../pack-frames.mjs'
import { byId } from '../../src/gameplay/arsenal.js'
import { presentationIds, recordings, phases, missingReason } from '../../src/assets/first-person/catalog.js'

const [{ output }] = await build({
  configFile: false,
  build: {
    write: false, target: 'es2020', assetsInlineLimit: Infinity,
    lib: { entry: 'scripts/audit/motion-review.js', formats: ['iife'], name: 'MotionReview' },
  },
})
if (output.length !== 1 || output[0].type !== 'chunk') throw Error('预览存在未打包的外部依赖')
const [head, tail] = readFileSync('scripts/audit/motion-review.html', 'utf8').split('<!-- bundle -->')
const js = output[0].code.replaceAll('</script>', '<\\/script>')
const auditDir = resolve('../media/素材核验')
const target = resolve(auditDir, '第一人称动作预览.html')
mkdirSync(auditDir, { recursive: true })
writeFileSync(target, head)
for (const id of presentationIds) {
  const file = resolve('../media/原皮手持/' + id + '.png')
  if (recordings[id].idle && existsSync(file))
    appendFileSync(target, '<script type="application/octet-stream" id="still-' + id + '">' + readFileSync(file, 'base64') + '</script>\n')
}
appendFrames(target)
appendAudio(target)
appendFileSync(target, '<script>' + js + '</script>' + tail)
console.log(target)

const rows = [[
  '购买顺序','分类','名称','ID','动作','实机素材状态','说明','视频来源','开始秒','结束秒（不含）',
  '起始帧（从 0 计）','结束帧（不含）','录屏宽度','录屏高度','录屏平均帧率','帧率类型',
  '有效画幅宽','有效画幅高','导出帧数','播放格式','全幅静态图','处理方法',
]]
for (const [index, id] of presentationIds.entries()) {
  const item = byId[id]
  for (const phase of phases) {
    const clip = recordings[id][phase]
    const status = !clip ? '缺失' : phase !== 'idle' ? '已收录' : clip.times.length === 1 ? '仅静态' : '短待机'
    const still = '../原皮手持/' + id + '.png'
    rows.push([index + 1, item.category === 'rifle' ? '步枪' : item.categoryText, item.name, id, phase, status,
      clip ? clip.note : missingReason(id, phase), clip?.source, clip?.start, clip?.end,
      clip?.firstFrame, clip && clip.firstFrame + clip.times.length, clip && 3024, clip && 1964,
      clip?.fps, clip && 'VFR', clip?.width, clip?.height, clip?.times.length, clip?.ext,
      clip && phase === 'idle' && existsSync(resolve(auditDir, still)) ? still : '',
      clip && '截取 y=164 起的游戏画幅，固定天空背景差分、局部软边抠像与去色溢，透明 WebP 原位合成，按源时间戳回放'])
  }
}
const statusFile = resolve(auditDir, '第一人称素材核验.csv')
const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"'
writeFileSync(statusFile, '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n')
console.log(statusFile)
