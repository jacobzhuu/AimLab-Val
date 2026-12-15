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

// Links only. The offline report contains our renders, not video frames.
const references = {
  classic:  ['BV1JQ4y1h7q5', 14.2, '后缘凹槽与双手位置'],
  shorty:   ['BV1bQ4y1h7At', 15, '前托手与向下弯曲的近端'],
  frenzy:   ['BV1sy4y1G7Vq', 16.55, '宽背、斜面和左手高度'],
  ghost:    ['BV1Sf4y1N7Hb', 14.6, '细长前端和收窄尾部'],
  bandit:   ['BV1W4iCBnEPx', 88.85, '分屏左侧，仅比较轮廓和色块'],
  sheriff:  ['BV1T64y1Y72a', 14.27, '抬高的后缘与中间凹面'],
  stinger:  ['BV1uq4y1U7Ui', 4.8, '圆肩向窄尾的过渡'],
  spectre:  ['BV1ny4y1G7fp', 4.6, '横向装饰和双杆之间的空隙'],
  bucky:    ['BV1nL4y1Y7rF', 4.8, '圆背弧度和左手前伸幅度'],
  judge:    ['BV15U4y177AJ', 4.85, '高后框和宽侧面'],
  bulldog:  ['BV1Yf4y1H735', 4.5, '靠前的短桥与顶部平面'],
  guardian: ['BV1rU4y117Cg', 28.2, '开放后框与圆形近端'],
  phantom:  ['BV1hZ4y1S7Gy', 12.7, '低矮后框与圆角过渡'],
  vandal:   ['BV1Pg411V7PS', 4.9, '分段上沿、近端斜面与手腕'],
  warden:   ['BV124e767Ect', 1.3, '前移镜片与后部宽翼'],
  marshal:  ['BV1EL4y1Y7B8', 17.4, '镜片下方的留空与背部曲线'],
  outlaw:   ['BV1vg4y1U7Ad', 5.25, '镜筒外圈与低斜面'],
  operator: ['BV1P64y1Y7qM', 19.8, '大镜片占比及下方轮廓'],
  ares:     ['BV1LL4y1Y7qy', 18.1, '宽肩与前后高差'],
  odin:     ['BV1av411A7Gp', 11.4, '左手横向持握与宽顶面'],
}
const sources = weapons.map(({ id }) => {
  const [bv, time, focus] = references[id]
  const label = Math.floor(time / 60) + '分' + +(time % 60).toFixed(2) + '秒'
  return { url: 'https://www.bilibili.com/video/' + bv + '/?p=1&t=' + Math.floor(time), label, focus }
})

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
  /* Include the high optics above the centre of the 1600 × 900 frame. */
  .detail figure { aspect-ratio:40/27 }
  .detail img { width:200% }
  figcaption { position:absolute; left:12px; top:12px; color:white; background:#0a171fdf;
    border-left:3px solid #acb9bf; padding:5px 10px; font-weight:600; font-size:14px }
  figure + figure figcaption { color:var(--accent); border-color:currentColor }
  footer { margin:15px 0 10px; font-size:13px; color:#9eb2bb }
  .source { display:flex; align-items:baseline; gap:8px 16px; flex-wrap:wrap }
  .source a { text-decoration:underline; text-underline-offset:4px; color:var(--accent); font-weight:600 }
  .source a:hover { color:white }
  .source span { color:#d4e3e7 }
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
    <div class="source"><a target="_blank" rel="noopener noreferrer"></a><span></span></div>
    <div class="hint">按 ← / → 切换装备</div>
  </footer>
  <nav aria-label="选择装备">${choices}</nav>
</main>
<script>
const frames = ${JSON.stringify(frames)}
const sources = ${JSON.stringify(sources)}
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
  const { url, label, focus } = sources[selected]
  const link = document.querySelector('.source a')
  link.href = url
  link.textContent = '实机参考 · ' + label + ' ↗'
  link.setAttribute('aria-label', name + '实机参考，' + label + '，在新窗口播放')
  document.querySelector('.source span').textContent = focus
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
