import { byId } from '../../src/gameplay/arsenal.js'
import { presentationIds as ids, phases, recordings, missingReason } from '../../src/assets/first-person/catalog.js'
import { clips } from '../../src/assets/first-person/frames.js'
import takes from '../../src/assets/first-person/audio/takes.json' with { type: 'json' }
import { reviewTrack, indexAt } from './motion-review-track.js'
import { createReviewAudio } from './motion-review-audio.js'

const art = import.meta.glob('../../src/art/shop/*.webp', { eager: true, query: '?inline', import: 'default' })
const labels = { idle: '待机', unequip: '收起', equip: '切入', reload: '换弹' }
const get = id => document.getElementById(id)
const title = id => id[0].toUpperCase() + id.slice(1)
const indexText = i => String(i + 1).padStart(2, '0')
const count = phase => ids.filter(id => recordings[id][phase]).length
const source = document.querySelector('canvas')
const ctx = source.getContext('2d')
const timeline = get('time')
const status = get('status')
const choices = []
const jump = {}
const cache = new Map()
let id, track, cursor = 0, loop = true, playing = false, busy = true, lastTick
let frame, revision = 0, run = 0, shown
let muted = false

async function decodeSound(context, id, phase) {
  const raw = atob(get('audio-' + id + '-' + phase).textContent)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return context.decodeAudioData(bytes.buffer)
}

const sound = createReviewAudio(takes, decodeSound, error => {
  status.textContent = '录音无法播放 · ' + error.message
})

function audioControls() {
  const item = takes[id] ?? {}
  const fire = get('fire')
  fire.disabled = muted || !item.fire
  fire.textContent = item.fire ? '试听开火声' : '开火声缺失'
  fire.title = item.fire ? '仅试听录音，不播放开火画面' : '没有可用的独立开火录音'
  get('mute').setAttribute('aria-pressed', muted)
  get('mute').textContent = muted ? '解除静音' : '静音'
  const info = ['equip', 'reload', 'fire'].map(p => {
    const name = p === 'fire' ? '开火' : labels[p]
    const take = item[p]
    if (!take) return name + '缺失'
    return name + (take.offset ? ' +' + Math.round(take.offset * 1000) + ' ms' : '已录')
  })
  get('audioInfo').textContent = '原片音效　' + info.join('　')
}

function decode(id, { phase, index }) {
  const key = id + ':' + phase + ':' + index
  let promise = cache.get(key)
  if (promise) cache.delete(key)
  else {
    const image = new Image()
    image.src = clips[id][phase].frames[index]
    promise = image.decode().then(() => image, () => null)
  }
  cache.set(key, promise)
  if (cache.size > 10) cache.delete(cache.keys().next().value)
  return promise
}

function paint(c, image, clip, index) {
  const [x, y, w, h] = clip.rects[index]
  if (!image || image.width !== w || image.height !== h) throw Error('解码尺寸异常 · ' + (clip.start + clip.times[index]).toFixed(3) + ' s')
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  const scale = c.canvas.width / clip.width
  c.drawImage(image, x * scale, y * scale, w * scale, h * scale)
}

async function show(t) {
  const ticket = ++revision
  if (!track.frames.length) return
  cursor = Math.max(0, Math.min(track.duration, t))
  timeline.value = cursor
  get('clock').value = cursor.toFixed(3) + ' / ' + track.duration.toFixed(3) + ' s'
  const i = indexAt(track.frames, cursor)
  const selected = track.frames[i]
  if (playing && !muted) {
    const start = track.frames[track.starts[selected.phase]].time
    sound.sync(selected.phase, cursor - start, +get('speed').value)
  }
  if (shown === selected) return
  const { phase, index } = selected
  const clip = recordings[id][phase]
  const pending = decode(id, selected)
  for (let j = 1; j <= 4 && j < track.frames.length; j++) decode(id, track.frames[(i + j) % track.frames.length])
  const image = await pending
  if (ticket !== revision) return
  paint(ctx, image, clip, index)
  shown = selected
  get('source').textContent = labels[phase] + '　' + (index + 1) + ' / ' + clip.times.length + ' 帧'
  get('capture').textContent = clip.source + ' · ' + clip.width + ' × ' + clip.height + ' · VFR 均值 ' + clip.fps.toFixed(2) + ' fps'
  get('stamp').textContent = '原片 ' + (clip.start + clip.times[index]).toFixed(3) + ' s'
  get('info').textContent = [labels[phase] + '　' + clip.start.toFixed(3) + '–' + clip.end.toFixed(3) + ' s', clip.note].filter(Boolean).join('　')
  for (const p of phases) jump[p].setAttribute('aria-pressed', p === phase)
}

function select(index) {
  play(false)
  revision++
  shown = null
  cursor = 0
  id = ids[(index + ids.length) % ids.length]
  track = reviewTrack(recordings[id])
  audioControls()
  const empty = !track.frames.length
  ctx.clearRect(0, 0, source.width, source.height)
  get('name').innerHTML = '<b>' + byId[id].name + '</b><span>' + title(id) + '</span>'
  get('empty').hidden = !empty
  get('empty').textContent = empty ? missingReason(id, 'idle') : ''
  get('source').textContent = empty ? '录屏缺失' : '正在解码…'
  for (const key of ['info', 'capture', 'stamp', 'clock']) get(key).textContent = ''
  status.textContent = ''
  choices.forEach((b, i) => b.setAttribute('aria-pressed', ids[i] === id))
  for (const phase of phases) {
    const b = jump[phase]
    const tag = b.querySelector('small')
    const clip = recordings[id][phase]
    tag.textContent = !clip ? '缺失' : clip.times.length === 1 ? '静态' : clip.times.length + ' 帧'
    tag.classList.toggle('present', !!clip)
    b.setAttribute('aria-pressed', 'false')
    b.dataset.missing = !clip
    b.title = clip ? [clip.source, clip.start.toFixed(3) + '–' + clip.end.toFixed(3) + ' s', clip.note].filter(Boolean).join(' · ') : missingReason(id, phase)
  }
  timeline.max = track.duration
  timeline.value = 0
  for (const button of [timeline, get('play'), get('back'), get('forward')]) button.disabled = track.frames.length <= 1
  show(0).catch(fail)
}

function play(on) {
  run++
  cancelAnimationFrame(frame)
  sound.stop()
  playing = on && track.frames.length > 1
  get('play').textContent = playing ? '暂停' : '播放'
  if (!playing) return
  if (!muted) sound.prepare(id)
  if (cursor >= track.duration) cursor = 0
  lastTick = undefined
  frame = requestAnimationFrame(tick)
}

async function tick(now) {
  const playback = run
  const seconds = Math.min(0.1, (now - (lastTick ?? now)) / 1000)
  lastTick = now
  const t = cursor + seconds * +get('speed').value
  const pending = show(loop ? t % track.duration : t)
  const ticket = revision
  await pending.catch(fail)
  if (!playing || ticket !== revision || playback !== run) return
  if (!loop && t >= track.duration) return play(false)
  frame = requestAnimationFrame(tick)
}

function seek(t) {
  play(false)
  show(t).catch(fail)
}

function step(delta) {
  const n = track.frames.length
  if (n <= 1) return
  const i = Math.max(0, Math.min(n - 1, indexAt(track.frames, cursor) + delta))
  seek(track.frames[i].time)
}

function bind() {
  get('coverage').textContent = phases.map(p => labels[p] + ' ' + count(p)).join('　')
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
    b.dataset.missing = !clips[id]
    b.title = title(id) + (!clips[id] ? ' · 录屏缺失' : '')
    b.onclick = () => select(i)
    choices.push(b)
    group.append(b)
  })
  for (const phase of phases) {
    const b = document.createElement('button')
    b.innerHTML = labels[phase] + '<small></small>'
    b.onclick = () => {
      const start = track.starts[phase]
      if (start == null) {
        play(false)
        status.textContent = labels[phase] + ' · ' + missingReason(id, phase)
        return
      }
      status.textContent = ''
      seek(track.frames[start].time)
      if (phase !== 'idle') play(true)
    }
    document.querySelector('.actions').append(b)
    jump[phase] = b
  }
  get('prev').onclick = () => select(ids.indexOf(id) - 1)
  get('next').onclick = () => select(ids.indexOf(id) + 1)
  get('back').onclick = () => step(-1)
  get('forward').onclick = () => step(1)
  get('play').onclick = () => play(!playing)
  get('mute').onclick = () => {
    muted = !muted
    sound.stop()
    if (!muted && playing) sound.prepare(id)
    audioControls()
  }
  get('fire').onclick = () => {
    play(false)
    sound.prepare(id)
    sound.sync('fire', 0, 1)
    const take = takes[id].fire
    status.textContent = '开火声试听 · 原片 ' + take.start.toFixed(3) + '–' + take.end.toFixed(3) + ' s · 仅音频'
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) play(false)
  })
  get('loop').onclick = () => get('loop').setAttribute('aria-pressed', loop = !loop)
  get('export').onclick = () => review(false).catch(fail)
  get('backdrop').onchange = e => { document.querySelector('figure').dataset.backdrop = e.target.value }
  timeline.oninput = () => seek(+timeline.value)
  window.addEventListener('keydown', e => {
    if (busy || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('select')) return
    if (e.code === 'Space') {
      if (!e.repeat) play(!playing)
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') step(e.code === 'ArrowLeft' ? -1 : 1)
    else return
    e.preventDefault()
  })
}

function contactSheet() {
  const canvas = document.createElement('canvas')
  const width = 640, height = 360, gap = 18, margin = 42, top = 146, caption = 60
  canvas.width = 4 * width + 3 * gap + 2 * margin
  canvas.height = top + 5 * (height + caption) + 4 * gap + margin
  const c = canvas.getContext('2d', { alpha: false })
  c.imageSmoothingQuality = 'high'
  function text(value, x, y, size, color = '#f4f8fb', weight = 600) {
    c.font = weight + ' ' + size + 'px system-ui, "PingFang SC", sans-serif'
    c.fillStyle = color
    c.fillText(value, x, y)
  }
  c.fillStyle = '#0b131a'
  c.fillRect(0, 0, canvas.width, canvas.height)
  text('第一人称待机总图', margin, 71, 48)
  text('默认外观   /   右手视角   /   16∶9 全幅   /   按购买页排序', margin, 114, 25, '#a3b8c4')
  c.textAlign = 'right'
  text('AIMLAB-VAL', canvas.width - margin, 65, 32, '#77edc7', 750)
  text('实机待机 ' + count('idle') + ' / ' + ids.length + '　·　时间对应原始录屏', canvas.width - margin, 113, 26, '#a3b8c4')
  async function add(i, id) {
    const x = margin + i % 4 * (width + gap)
    const y = top + Math.floor(i / 4) * (height + caption + gap)
    const clip = recordings[id].idle
    if (clip) {
      const gradient = c.createLinearGradient(x, y, x, y + height)
      gradient.addColorStop(0, '#d3dfe6')
      gradient.addColorStop(1, '#90a6b3')
      c.fillStyle = gradient
      c.fillRect(x, y, width, height)
      const still = get('still-' + id)
      const image = new Image()
      image.src = still ? 'data:image/png;base64,' + still.textContent : clips[id].idle.frames[0]
      await image.decode()
      const [px, py, w, h] = still ? [0, 0, clip.width, clip.height] : clip.rects[0]
      if (!image || image.width !== w || image.height !== h) throw Error('待机画幅异常 · ' + id)
      const scale = width / clip.width
      c.drawImage(image, x + px * scale, y + py * scale, w * scale, h * scale)
    } else {
      c.fillStyle = '#111f29'
      c.fillRect(x, y, width, height)
      c.textAlign = 'center'
      text('缺少待机画面', x + width / 2, y + height / 2 + 10, 29, '#f5c28d')
    }
    c.fillStyle = '#192934'
    c.fillRect(x, y + height, width, caption)
    c.textAlign = 'left'
    const line = y + height + 40
    text(indexText(i), x + 17, line, 26, '#77edc7')
    text(byId[id].name, x + 74, line, 29)
    text(title(id), x + 155, line, 26, '#b2c7d0', 500)
    c.textAlign = 'right'
    text(clip ? clip.start.toFixed(3) + ' s' : '缺失', x + width - 16, line, 22, clip ? '#b2c7d0' : '#f5c28d')
  }
  return { canvas, add }
}

// Measure the actual decoded alpha at the same screen coordinates for every
// frame. A change between the last frame and idle is a diagnostic, not a pass
// threshold. Cut-out quality and pose still need visual review.
async function auditClips(id, c) {
  const samples = []
  const { width, height } = c.canvas
  let idle
  function delta(a, b) {
    let total = 0
    for (let i = 3; i < a.length; i += 4) total += Math.abs(a[i] - b[i])
    return +(total / (255 * width * height)).toFixed(6)
  }
  for (const phase of phases) {
    const clip = recordings[id][phase]
    if (!clip) {
      samples.push({ phase, missing: missingReason(id, phase) })
      continue
    }
    const frames = []
    let prev
    for (const [i, time] of clip.times.entries()) {
      const pending = decode(id, { phase, index: i })
      for (let j = i + 1; j < Math.min(i + 4, clip.times.length); j++) decode(id, { phase, index: j })
      const image = await pending
      paint(c, image, clip, i)
      const data = c.getImageData(0, 0, width, height).data
      let pixels = 0
      for (let j = 3; j < data.length; j += 4) if (data[j] > 16) pixels++
      if (!idle && phase === 'idle') idle = data
      frames.push({ pts: clip.start + time, pixels, alphaDelta: prev ? delta(prev, data) : null })
      prev = data
    }
    const ok = frames.every(f => f.pixels > 0 && f.pixels < width * height)
    samples.push({ phase, ok, frames, endToIdle: idle ? delta(prev, idle) : null })
  }
  const tested = samples.filter(s => s.frames)
  return { id, ok: tested.length ? tested.every(s => s.ok) : null, samples }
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
  probe.width = 320
  probe.height = 180
  const c = probe.getContext('2d', { willReadFrequently: true })
  const results = []
  const decoder = audit && new OfflineAudioContext(2, 1, 48000)
  try {
    for (const [i, id] of ids.entries()) {
      status.textContent = (audit ? '检查透明帧' : '生成总图') + '　' + (i + 1) + ' / ' + ids.length
      await sheet.add(i, id)
      if (audit) {
        const row = await auditClips(id, c)
        row.audio = []
        for (const phase of Object.keys(takes[id] ?? {})) {
          const buffer = await decodeSound(decoder, id, phase)
          const audible = buffer.getChannelData(0).some(x => Math.abs(x) > 0.0001)
          row.audio.push({ phase, duration: buffer.duration, audible })
        }
        results.push(row)
      }
      await new Promise(resolve => setTimeout(resolve, 0))
    }
    if (audit) {
      const tested = results.flatMap(r => r.samples.filter(s => s.frames))
      const audio = results.flatMap(r => r.audio)
      status.textContent = '解码与透明区域检查通过 ' + tested.filter(s => s.ok).length + ' / ' + tested.length + ' 段'
        + '　非静音录音 ' + audio.filter(s => s.audible).length + ' / ' + audio.length + ' 段'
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
    cache.clear()
    setBusy(false)
    if (resume) play(true)
  }
}

function fail(error) {
  play(false)
  console.error(error)
  status.classList.add('error')
  status.textContent = '预览失败 · ' + error.message
  window.dispatchEvent(new CustomEvent('review-error', { detail: String(error.stack || error) }))
}

async function setup() {
  bind()
  select(0)
  setBusy(false)
  if (location.hash === '#audit') await review(true)
}

setup().catch(fail)
