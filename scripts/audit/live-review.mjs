import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { appendAudio, appendFrames, appendSurfaces } from '../pack-frames.mjs'

const [{ output }] = await build({
  configFile: false,
  build: {
    write: false, target: 'es2020', assetsInlineLimit: Infinity,
    lib: { entry: 'scripts/audit/live-review.js', formats: ['iife'], name: 'LiveReview' },
  },
})
// The game's audio catalog uses ?no-inline. appendAudio supplies the same
// files as lazy data blocks so the standalone never needs a local server.
const bundled = output.filter(file => file.type !== 'asset' || !file.fileName.endsWith('.wav'))
if (bundled.length !== 1 || bundled[0].type !== 'chunk') throw Error('动态预览含未打包的外部依赖')
const [head, tail] = readFileSync('scripts/audit/live-review.html', 'utf8').split('<!-- bundle -->')
const target = resolve('../media/第一人称动态预览.html')
mkdirSync(resolve('../media'), { recursive: true })
writeFileSync(target, head)
appendSurfaces(target)
appendFrames(target)
appendAudio(target)
appendFileSync(target, '<script type="text/plain">' + readFileSync('node_modules/three/LICENSE', 'utf8') + '</script>')
appendFileSync(target, '<script>' + bundled[0].code.replaceAll('</script>', '<\\/script>') + '</script>' + tail)
console.log(target)
