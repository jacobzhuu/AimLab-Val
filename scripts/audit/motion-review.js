import { createScene } from '../../src/scene.js'
import { defaults, session } from '../../src/gameplay/training.js'
import { byId } from '../../src/gameplay/arsenal.js'
import { stowDuration } from '../../src/viewmodel/equipMotion.js'
import { presentationIds as ids, recordings } from '../../src/assets/first-person/catalog.js'

const art = import.meta.glob('../../src/art/shop/*.webp', { eager: true, query: '?inline', import: 'default' })
const labels = { idle: '待机', unequip: '收起', equip: '切出', reload: '换弹' }
const phases = Object.keys(labels)
const missing = ids.flatMap(id => phases.filter(phase => !recordings[id][phase])).length
const total = ids.length * phases.length
const get = id => document.getElementById(id)
const title = id => id[0].toUpperCase() + id.slice(1)
const indexText = i => String(i + 1).padStart(2, '0')
const source = document.querySelector('canvas')
const timeline = get('time')
const status = get('status')
const choices = []
const jump = {}
let view, current = 0, cursor = 0, loop = true, playing = false, busy = true, lastTick

// Replay one item's complete exit and return on the same clock as the live
// scene. Extra holds only separate actions for inspection.
function timings(w) {
  const unequip = 1
  const equip = unequip + stowDuration
  const reload = unequip + w.equip + 0.45
  return { idle: 0, unequip, equip, reload, end: reload + w.refill + 0.65 }
}

function render(w, t) {
  const { unequip, reload } = timings(w)
  const m = {
    slot: w.slot, weaponId: w.id, charge: 1, left: false, legacySkin: false,
    sniper: w.category === 'sniper', zoom: w.zoom, inspect: 0, ads: 0, optical: 0,
    focus: 0, recoil: 0, shotAge: Infinity, shotGap: Infinity, shotLean: 0,
    equipDuration: w.equip, equipAge: Infinity, reloadDuration: w.refill, reload: 0,
  }
  view.project(m)
  const age = t - unequip
  if (age >= 0 && age < w.equip) {
    // Exit is intentionally monotonic in play. On a seek, restore the
    // original visible pose first, even when dragging backwards.
    if (age < stowDuration) view.render(0, unequip, m)
    m.equipAge = age
  } else if (t >= reload && t < reload + w.refill) {
    m.reload = Math.max(Number.EPSILON, (t - reload) / w.refill)
  }
  return view.render(0, t, m)
}

function show(t) {
  const w = byId[ids[current]]
  const { end } = timings(w)
  cursor = Math.max(0, Math.min(end, t))
  const { phase, recorded } = render(w, cursor)
  timeline.value = cursor
  get('clock').value = cursor.toFixed(3) + ' / ' + end.toFixed(3) + ' s'
  get('source').textContent = (recorded ? '本地实机素材' : '项目内置 3D') + ' · ' + labels[phase]
  for (const p of phases) jump[p].setAttribute('aria-pressed', p === phase)
}

function select(index) {
  current = (index + ids.length) % ids.length
  const id = ids[current]
  const w = byId[id]
  view.prepare(w, false)
  get('name').innerHTML = '<b>' + w.name + '</b><span>' + title(id) + '</span>'
  choices.forEach((b, i) => b.setAttribute('aria-pressed', i === current))
  for (const phase of phases) {
    const tag = jump[phase].querySelector('small')
    const clip = recordings[id][phase]
    tag.textContent = clip ? '已收录' : '缺实机'
    tag.classList.toggle('present', !!clip)
    jump[phase].title = clip ? [clip.source, clip.start + '–' + clip.end + ' s',
      clip.width + ' × ' + clip.height, clip.fps + ' fps'].join(' · ') : '实机' + labels[phase] + '素材缺失'
  }
  timeline.max = timings(w).end
  lastTick = undefined
  show(0)
}

let frame
function play(on) {
  cancelAnimationFrame(frame)
  playing = on
  get('play').textContent = on ? '暂停' : '播放'
  if (!on) return
  if (cursor >= +timeline.max) show(0)
  lastTick = undefined
  frame = requestAnimationFrame(tick)
}

function tick(now) {
  const seconds = Math.min(0.1, (now - (lastTick ?? now)) / 1000)
  lastTick = now
  const t = cursor + seconds * +get('speed').value
  show(loop ? t % +timeline.max : t)
  if (!loop && t >= +timeline.max) return play(false)
  frame = requestAnimationFrame(tick)
}

function seek(t) {
  play(false)
  show(t)
}

function bind() {
  get('coverage').textContent = '实机已收录 ' + (total - missing) + ' / ' + total
  const nav = document.querySelector('nav')
  let category, group
  ids.forEach((id, i) => {
    const w = byId[id]
    if (category !== w.category) {
      category = w.category
      const section = document.createElement('section')
      section.innerHTML = '<h2>' + (category === 'rifle' ? '步枪' : w.categoryText) + '</h2><div class="group"></div>'
      nav.append(section)
      group = section.lastElementChild
    }
    const b = document.createElement('button')
    const image = new Image()
    image.src = art['../../src/art/shop/' + id + '.webp']
    image.alt = ''
    b.append(image, w.name)
    b.title = title(id)
    b.onclick = () => select(i)
    choices.push(b)
    group.append(b)
  })
  for (const phase of phases) {
    const b = document.createElement('button')
    b.innerHTML = labels[phase] + '<small></small>'
    b.onclick = () => {
      const t = timings(byId[ids[current]])[phase]
      // When paused, show a visible key pose. In playback start at the
      // boundary, including the short interval before the incoming pose.
      const offset = phase === 'unequip' ? stowDuration * 0.35 : phase === 'idle' ? 0 : 0.16
      show(t + (playing ? 1e-8 : offset))
      lastTick = undefined
    }
    document.querySelector('.actions').append(b)
    jump[phase] = b
  }
  get('prev').onclick = () => select(current - 1)
  get('next').onclick = () => select(current + 1)
  get('back').onclick = () => seek(cursor - 1 / 60)
  get('forward').onclick = () => seek(cursor + 1 / 60)
  get('play').onclick = () => play(!playing)
  get('loop').onclick = () => get('loop').setAttribute('aria-pressed', loop = !loop)
  get('export').onclick = () => review(false).catch(fail)
  timeline.oninput = () => seek(+timeline.value)
  window.addEventListener('keydown', e => {
    if (busy || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('select')) return
    if (e.code === 'Space') {
      if (!e.repeat) play(!playing)
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') seek(cursor + (e.code === 'ArrowLeft' ? -1 : 1) / 60)
    else return
    e.preventDefault()
  })
  window.addEventListener('resize', () => { if (!busy) show(cursor) })
}

function contactSheet() {
  const canvas = document.createElement('canvas')
  const width = 640, height = 360, gap = 18, margin = 42, top = 146, caption = 60
  canvas.width = 4 * width + 3 * gap + 2 * margin
  canvas.height = top + 5 * (height + caption) + 4 * gap + margin
  const c = canvas.getContext('2d', { alpha: false })
  function text(value, x, y, size, color = '#f4f8fb', weight = 600) {
    c.font = weight + ' ' + size + 'px system-ui, "PingFang SC", sans-serif'
    c.fillStyle = color
    c.fillText(value, x, y)
  }
  c.fillStyle = '#0b131a'
  c.fillRect(0, 0, canvas.width, canvas.height)
  text('第一人称待机总图', margin, 71, 48)
  text('项目 3D 基线   /   右手视角   /   16∶9 全幅   /   按购买页排序', margin, 114, 25, '#a3b8c4')
  c.textAlign = 'right'
  text('AIMLAB-VAL', canvas.width - margin, 65, 32, '#77edc7', 750)
  text('实机动作缺失 ' + missing + ' / ' + total, canvas.width - margin, 113, 26, '#f5c28d')
  function add(i, w, recorded) {
    const x = margin + i % 4 * (width + gap)
    const y = top + Math.floor(i / 4) * (height + caption + gap)
    c.drawImage(source, x, y, width, height)
    c.fillStyle = '#192934'
    c.fillRect(x, y + height, width, caption)
    c.textAlign = 'left'
    const line = y + height + 40
    text(indexText(i), x + 17, line, 26, '#77edc7')
    text(w.name, x + 74, line, 29)
    text(title(w.id), x + 155, line, 26, '#b2c7d0', 500)
    c.textAlign = 'right'
    text(recorded ? '实机待机' : '项目 3D', x + width - 16, line, 22, '#b2c7d0')
  }
  return { canvas, add }
}

// Compare the lower-right region with the same item's hold. A minimum
// channel delta suppresses rounding and small changes in scene lighting.
function sampleMotion(w, ctx, sheet, i) {
  const { unequip, equip, reload, end } = timings(w)
  const samples = []
  let idle
  function sample(expected, t) {
    const { id, phase, visible, progress, recorded } = render(w, t)
    if (!idle) sheet.add(i, w, recorded)
    ctx.drawImage(source, 0, 0, 160, 90)
    const data = ctx.getImageData(80, 36, 80, 54).data
    idle ??= data
    let changedPixels = 0, lo = 255, hi = 0
    for (let j = 0; j < data.length; j += 4) {
      const delta = Math.abs(data[j] - idle[j]) + Math.abs(data[j+1] - idle[j+1]) + Math.abs(data[j+2] - idle[j+2])
      if (delta > 60) changedPixels++
      lo = Math.min(lo, data[j+1])
      hi = Math.max(hi, data[j+1])
    }
    const ok = w.id === id && phase === expected && visible && progress >= 0 && progress <= 1 && hi - lo > 20
    samples.push({ expected, t, id, phase, visible, progress, recorded, changedPixels, ok })
  }
  sample('idle', 0)
  for (const p of [0.3, 0.7]) sample('unequip', unequip + stowDuration * p)
  for (const p of [0.2, 0.5, 0.85]) sample('equip', equip + (w.equip - stowDuration) * p)
  sample('idle', unequip + w.equip + 0.1)
  for (const p of [0.2, 0.5, 0.85]) sample('reload', reload + w.refill * p)
  sample('idle', end)
  // Compare like for like. The ordinary idle has time-dependent breathing,
  // so use the initial clock again after the final action.
  sample('idle', 0)
  const restored = samples.at(-1).changedPixels === 0
  const changed = phases.filter(p => p !== 'idle').every(p => samples.some(s => s.phase === p && s.changedPixels > 40))
  return { id: w.id, ok: restored && changed && samples.every(s => s.ok), restored, samples }
}

function setBusy(value) {
  busy = value
  document.querySelector('main').setAttribute('aria-busy', value)
  document.querySelector('.workspace').inert = value
  get('export').disabled = value
}

async function review(audit) {
  const resume = playing
  play(false)
  setBusy(true)
  const sheet = contactSheet()
  const probe = document.createElement('canvas')
  probe.width = 160
  probe.height = 90
  const ctx = probe.getContext('2d', { willReadFrequently: true })
  const results = []
  try {
    // Keep the same, exact aspect on small or high-DPI screens.
    source.style.width = '1280px'
    source.style.height = '720px'
    view.resize(1)
    view.renderer.setPixelRatio(1)
    for (const [i, id] of ids.entries()) {
      status.textContent = (audit ? '检查动作' : '生成总图') + '　' + (i + 1) + ' / ' + ids.length
      if (audit) results.push(sampleMotion(byId[id], ctx, sheet, i))
      else sheet.add(i, byId[id], render(byId[id], 0).recorded)
      await new Promise(resolve => setTimeout(resolve, 0))
    }
    if (audit) {
      const passed = results.filter(r => r.ok).length
      status.textContent = '项目动作抽帧检查通过 ' + passed + ' / ' + ids.length
      window.dispatchEvent(new CustomEvent('review-ready', { detail: { sheet: sheet.canvas, results } }))
    } else {
      const blob = await new Promise(resolve => sheet.canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw Error('无法生成 PNG')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = '第一人称待机总图.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      status.textContent = '待机总图已生成'
    }
  } finally {
    source.style.width = source.style.height = ''
    view.resize(1)
    setBusy(false)
    show(cursor)
    if (resume) play(true)
  }
}

function fail(error) {
  console.error(error)
  status.classList.add('error')
  status.textContent = '预览失败 · ' + error.message
  window.dispatchEvent(new CustomEvent('review-error', { detail: String(error.stack || error) }))
}

async function setup() {
  view = createScene(source)
  await view.artReady
  view.refresh(session('free'), defaults, 'playing')
  bind()
  select(0)
  setBusy(false)
  status.textContent = ''
  if (location.hash === '#audit') await review(true)
}

setup().catch(fail)
