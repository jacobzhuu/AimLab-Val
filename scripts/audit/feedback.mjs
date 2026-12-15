// Build an offline side-by-side replay. Only the changed code paths use the
// baseline revision. Both cameras share the same scene, art and field of view.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { build } from 'vite'

const base = '97f744c'
const previous = '?previous'
const files = new Set([
  'src/scene.js', 'src/gameplay/handling.js', 'src/gameplay/recoil.js', 'src/sound.js',
  'src/viewmodel/shotMotion.js', 'src/viewmodel/viewmodel.js',
])
const [{ output }] = await build({
  configFile: false,
  plugins: [{
    name: 'feedback-comparison',
    enforce: 'pre',
    resolveId(id, importer) {
      if (!importer || !id.startsWith('.') || !(id.endsWith(previous) || importer.endsWith(previous))) return
      const path = resolve(dirname(importer), id.split('?')[0])
      if (files.has(relative(process.cwd(), path).replaceAll('\\', '/'))) return path + previous
    },
    load(id) {
      if (!id.endsWith(previous)) return
      const path = relative(process.cwd(), id.split('?')[0]).replaceAll('\\', '/')
      if (files.has(path)) return execFileSync('git', ['show', base + ':' + path], { encoding: 'utf8' })
    },
  }],
  build: {
    write: false, target: 'es2020', assetsInlineLimit: Infinity,
    lib: { entry: 'scripts/audit/feedback.js', formats: ['iife'], name: 'FeedbackReview' },
  },
})
if (output.length !== 1 || output[0].type !== 'chunk') throw Error('预览存在未打包的外部依赖')
const html = readFileSync('scripts/audit/feedback.html', 'utf8')
const js = output[0].code.replaceAll('</script>', '<\\/script>')
const license = readFileSync('node_modules/three/LICENSE', 'utf8')
const target = resolve('../media/手枪与音效对照.html')
writeFileSync(target, html.replace('<!-- bundle -->', () =>
  '<script type="text/plain">' + license + '</script><script>' + js + '</script>'))
console.log(target)
