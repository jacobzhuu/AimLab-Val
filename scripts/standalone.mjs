import { readFileSync, writeFileSync } from 'node:fs'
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
writeFileSync('dist/SummitRange.html', page)
