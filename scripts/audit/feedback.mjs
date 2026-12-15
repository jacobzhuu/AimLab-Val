// Build an offline side-by-side replay. Only the changed code paths use the
// baseline revision. Both cameras share the same scene, art and field of view.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { build } from 'vite'

const long = process.argv.includes('--long')
const base = long ? '2c1c8e0' : '97f744c'
const name = long ? '狙击枪与机枪' : '手枪'
const title = long ? name + '对照' : name + '与音效对照'
const previous = '?previous'
const files = new Set([
  'src/scene.js', 'src/gameplay/handling.js', 'src/gameplay/recoil.js', 'src/sound.js',
  'src/gameplay/arsenal.js', 'src/gameplay/training.js', 'src/gameplay/sights.js', 'src/ui/reticle.js',
  'src/viewmodel/shotMotion.js', 'src/viewmodel/viewmodel.js', 'src/viewmodel/fieldKit.js',
])
const [{ output }] = await build({
  configFile: false,
  define: { __LONG__: JSON.stringify(long) },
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
  .replaceAll('{{name}}', name)
  .replaceAll('{{title}}', title)
const js = output[0].code.replaceAll('</script>', '<\\/script>')
const license = readFileSync('node_modules/three/LICENSE', 'utf8')
const target = resolve('../media/' + title + '.html')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, html.replace('<!-- bundle -->', () =>
  '<script type="text/plain">' + license + '</script><script>' + js + '</script>'))
console.log(target)
