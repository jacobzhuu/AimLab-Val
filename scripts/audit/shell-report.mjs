// Run after two captures with node scripts/audit/render.mjs --shells.
import { readFileSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { weapons } from '../../src/gameplay/arsenal.js'
import { silhouette } from '../../src/ui/silhouettes.js'

const target = fileURLToPath(new URL('../../../media/基础外观对照.html', import.meta.url))
const [before, after, output = target] = process.argv.slice(2)
if (!before || !after || extname(output) !== '.html')
  throw new Error('用法  node scripts/audit/shell-report.mjs 旧截图目录 新截图目录 [输出文件.html]')

function frame(directory, index) {
  const path = join(directory, 'still-' + String(index).padStart(4, '0') + '.jpg')
  const bytes = readFileSync(path)
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9)
    throw new Error('请检查截图文件 ' + path)
  return 'data:image/jpeg;base64,' + bytes.toString('base64')
}

// Keep full-resolution JPEGs intact. Only the currently displayed pair gets
// decoded. Pose indices must match the capture order in shells.html.
const frames = weapons.map((_, i) => [i, i + 100].map(n => [frame(before, n), frame(after, n)]))
const choices = weapons.map(w => `<button>${silhouette(w.id)}${w.name}</button>`).join('\n')
const page = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AimLab-Val · 基础外观对照</title>
<style>
  * { box-sizing:border-box }
  :root { background:#0b151b; color:#eef5f5; font:15px system-ui,sans-serif; --accent:#8fedd4 }
  main { margin:auto; padding:24px 0; width:min(95%, 1640px, 185vh) }
  header, section, .group, footer { display:flex; align-items:center; gap:12px }
  header, footer { justify-content:space-between; flex-wrap:wrap }
  header { margin-bottom:16px }
  h1 { margin:0; font-size:clamp(18px,2vw,28px); letter-spacing:.05em }
  h1 span { margin-left:.7em; color:var(--accent) }
  .group { padding:3px; background:#1c2c35; border-radius:7px; gap:0 }
  button { border:0; border-radius:5px; padding:9px 16px; background:transparent;
    font:inherit; font-weight:600; color:#b3c2c9; cursor:pointer; touch-action:manipulation }
  button:hover { background:#324851; color:white }
  button:focus-visible { outline:2px solid white; outline-offset:2px }
  button[aria-pressed=true] { background:var(--accent); color:#0b2728 }
  .views, nav { display:grid; gap:12px; grid-template-columns:1fr 1fr }
  figure { position:relative; overflow:hidden; margin:0; aspect-ratio:16/9; background:#17242c; border-radius:7px }
  img { position:absolute; bottom:0; right:0; width:100% }
  /* Anchor to the same lower-right 800 × 480 pixels in both 1600 × 900 frames. */
  .detail figure { aspect-ratio:5/3 }
  .detail img { width:200% }
  figcaption { position:absolute; left:12px; top:12px; color:white; background:#0a171fdf;
    border-left:3px solid #acb9bf; padding:5px 10px; font-weight:600; font-size:14px }
  figure + figure figcaption { color:var(--accent); border-color:currentColor }
  footer { margin:15px 0 10px; font-size:13px; color:#9eb2bb }
  output { color:var(--accent); font-variant-numeric:tabular-nums }
  nav { grid-template-columns:repeat(10,1fr); gap:6px }
  nav button { padding:9px 2px; background:#172831; font-size:14px }
  svg { display:block; margin:0 auto 6px; height:26px; width:88% }
  @media (max-width:900px) {
    main { width:95%; padding:14px 0 }
    nav { grid-template-columns:repeat(5,1fr) }
    section { gap:6px }
    button { font-size:14px; padding:9px 11px }
  }
  @media (max-width:680px) {
    .views { grid-template-columns:1fr; gap:8px }
    .hint { display:none }
    section { justify-content:space-between; width:100% }
    nav button { padding:6px 0 }
    svg { height:18px; margin-bottom:2px }
    figcaption { top:7px; left:7px; font-size:12px }
  }
</style>
<main>
  <header>
    <h1>基础外观对照<span aria-live="polite"></span></h1>
    <section>
      <div class="group" role="group" aria-label="姿态" id="poses">
        <button>手持</button><button>检视</button>
      </div>
      <div class="group" role="group" aria-label="画幅" id="framing">
        <button>局部</button><button>全幅</button>
      </div>
    </section>
  </header>
  <div class="views">
    <figure><img alt=""><figcaption>旧版</figcaption></figure>
    <figure><img alt=""><figcaption>新版</figcaption></figure>
  </div>
  <footer>
    <div>项目实机渲染　·　<output></output></div>
    <div class="hint">按 ← / → 切换装备</div>
  </footer>
  <nav aria-label="选择装备">${choices}</nav>
</main>
<script>
const frames = ${JSON.stringify(frames)}
const list = selector => [...document.querySelectorAll(selector)]
const items = list('nav button'), poses = list('#poses button'), framing = list('#framing button')
const images = list('img')
let selected = ${weapons.findIndex(w => w.id === 'vandal')}, pose = 0
// Keep framing independent. Inspection opens on the entire silhouette.
const crop = [0, 1]
function select(buttons, active) {
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)))
}
function render() {
  const name = items[selected].textContent
  document.querySelector('h1 span').textContent = name
  document.querySelector('output').textContent = (selected + 1) + ' / ' + items.length
  document.querySelector('.views').classList.toggle('detail', !crop[pose])
  select(items, selected)
  select(poses, pose)
  select(framing, crop[pose])
  images.forEach((image, i) => {
    image.alt = name + ' · ' + poses[pose].textContent + ' · ' + image.nextElementSibling.textContent
    image.src = frames[selected][pose][i]
  })
}
items.forEach((button, i) => button.onclick = () => { selected = i; render() })
poses.forEach((button, i) => button.onclick = () => { pose = i; render() })
framing.forEach((button, i) => button.onclick = () => { crop[pose] = i; render() })
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  e.preventDefault()
  selected = (selected + (e.key === 'ArrowLeft' ? -1 : 1) + items.length) % items.length
  if (items.includes(document.activeElement)) items[selected].focus()
  render()
})
render()
</script>
</html>`

writeFileSync(output, page)
console.log(resolve(output))
