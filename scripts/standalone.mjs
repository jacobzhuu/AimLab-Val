import { appendFrames, appendAudio, appendSurfaces } from './pack-frames.mjs'
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs'
const read = (path) => readFileSync('dist/' + path, 'utf8')
let page = read('index.html')
page = page.replace(
  /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
  (_, path) => '<script type="module">' + read(path).replaceAll('</script>', '<\\/script>') + '</script>',
)
page = page.replace(
  /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
  (_, path) => '<style>' + read(path) + '</style>',
)
if (/(src|href)="(\.\/)?assets\//.test(page)) throw new Error('Unbundled asset')
const licenses = ['three', '@fontsource/barlow-condensed', '@fontsource/rajdhani']
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
page = page.replace(
  '</body>',
  () => '<script type="text/plain" id="third-party-notices">' + licenses + '</script>\n</body>',
)
writeFileSync('dist/THIRD-PARTY-NOTICES.txt', licenses)
const standalone = 'dist/IndoorRange.html'
const end = page.lastIndexOf('</body>')
writeFileSync(standalone, page.slice(0, end))
appendSurfaces(standalone)
appendFrames(standalone, true)
appendAudio(standalone)
appendFileSync(standalone, page.slice(end))
if (process.platform === 'win32') {
  const launcher = readFileSync(new URL('./Play-Windows.cmd', import.meta.url), 'utf8')
  writeFileSync('dist/Play-Windows.cmd', launcher.replace(/\r?\n/g, '\r\n'))
}
