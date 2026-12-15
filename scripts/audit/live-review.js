import { createScene } from '../../src/scene.js'
import { createSound } from '../../src/sound.js'
import { audioTakes } from '../../src/assets/first-person/audio.js'
import { presentationIds as ids, recordings } from '../../src/assets/first-person/catalog.js'
import { byId } from '../../src/gameplay/arsenal.js'
import { resetCasting } from '../../src/gameplay/actionTrack.js'
import { projectEquip } from '../../src/viewmodel/equipMotion.js'
import { reloadCues } from '../../src/viewmodel/gestureCues.js'

const art = import.meta.glob('../../src/art/shop/*.webp', { eager: true, query: '?inline', import: 'default' })
const get = id => document.getElementById(id)
const title = id => id[0].toUpperCase() + id.slice(1)
const names = { idle: '静止', move: '移动', fire: '开火', equip: '切入', reload: '换弹' }
const buttons = [...document.querySelectorAll('[data-action]')]
const sound = createSound(audioTakes)
const motion = {
  moving: 0, sprint: 0, ads: 0, optical: 0, airborne: 0, recoil: 0, charge: 1, storm: 0, blades: 0,
  shotAge: Infinity, shotGap: Infinity, shotCount: 0, shotLean: 0, shotAlternate: false,
  reload: 0, inspect: 0, wind: 0, focus: 0, equipAge: Infinity, swap: 0, swayX: 0, swayY: 0,
  crouch: 0, stride: 0, strafe: 0, velocity: 0, land: 0, swing: 0, legacySkin: false,
}
resetCasting(motion)
let view, item, paused = false, muted = false, action = 'idle', ready = false, revision = 0
let time = 0, start = 0, duration = 0, last, fpsTime = 0, frames = 0
let category, selected
const choices = ids.map((id, i) => {
  const offer = byId[id]
  if (category !== offer.category) {
    category = offer.category
    const heading = document.createElement('h3')
    heading.textContent = category === 'rifle' ? '步枪' : offer.categoryText
    get('items').append(heading)
  }
  const button = document.createElement('button')
  button.className = 'choice'
  const img = new Image()
  img.src = art['../../src/art/shop/' + id + '.webp']
  img.alt = ''
  const label = document.createElement('span')
  label.innerHTML = offer.name + '<small>' + title(id) + '</small>'
  button.append(img, label)
  button.onclick = () => select(i, true)
  get('items').append(button)
  return button
})

function status() {
  get('status').textContent = (paused ? '已暂停 · ' : '') + names[action]
  get('pause').innerHTML = (paused ? '继续' : '暂停') + '<kbd>空格</kbd>'
  for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.action === action)
}

function prepareSound(id) {
  if (muted) return
  sound.unlock()
  sound.prepare(id)
}

function describe(i) {
  const id = ids[i], set = recordings[id]
  get('name').innerHTML = byId[id].name + '<small>' + title(id) + '</small>'
  get('index').textContent = String(i + 1).padStart(2, '0') + ' / ' + ids.length
  const video = set.idle ? '手持使用原片外观和原项目手模。录屏动作保留片中手型，已调整手套颜色。'
    : '原片未收录该款式，画面使用项目原有三维模型。'
  const coverage = phases => phases.map(phase => names[phase] + (set[phase] ? '已收录' : '缺失')).join('、')
  const audio = ['fire', 'equip', 'reload'].map(p => names[p] + (audioTakes[id]?.[p] ? '已收录' : '缺失'))
  get('notes').innerHTML = video + '<br><b>原片动作　</b>' + coverage(['equip', 'reload']) +
    '。缺失动作沿用项目演示。<br><b>原片录音　</b>' + audio.join('、') + '。缺失录音沿用项目音效。'
  choices.forEach((b, index) => b.setAttribute('aria-current', index === i))
  const nav = get('items'), button = choices[i]
  const top = button.getBoundingClientRect().top - nav.getBoundingClientRect().top
  if (top < 0 || top + button.offsetHeight > nav.clientHeight)
    nav.scrollTop += top - (nav.clientHeight - button.offsetHeight) / 2
}

async function select(index, animate) {
  const i = (index + ids.length) % ids.length
  const next = byId[ids[i]], ticket = ++revision
  selected = i
  ready = false
  sound.stopAction()
  if (animate) prepareSound(next.id)
  describe(i)
  await Promise.all([view.artReady, view.prepare(next, false)])
  if (ticket !== revision) return
  item = next
  Object.assign(motion, {
    weaponId: item.id, slot: item.slot, zoom: item.zoom, sniper: item.category === 'sniper',
    equipDuration: item.equip, reloadDuration: item.refill, shotCount: 0,
  })
  view.project(motion)
  get('loading').hidden = true
  ready = true
  play(animate ? 'equip' : 'idle')
}

function play(next) {
  if (!ready) return
  sound.stopAction()
  paused = false
  last = undefined
  start = time
  action = next
  duration = 0
  const gap = motion.shotAge
  Object.assign(motion, { equipAge: Infinity, replay: null, reload: 0, recoil: 0, shotAge: Infinity })
  if (next === 'fire') {
    duration = .68
    motion.shotCount = gap <= 1.5 / item.rate ? motion.shotCount + 1 : 1
    motion.shotGap = gap
    motion.shotAge = 0
    motion.recoil = 1
    view.prop.fire()
    if (!muted) sound.play('pulse', { weaponId: item.id, slot: item.slot })
  } else if (next === 'equip') {
    motion.equipAge = 0
    view.replay(motion, next, time)
    duration = motion.replay ? motion.replay.start - time + motion.replay.duration : item.equip
  } else if (next === 'reload') {
    duration = motion.reloadDuration = view.replay(motion, next, time) ?? item.refill
    motion.reload = Number.EPSILON
  }
  status()
}

function togglePause() {
  if (!ready) return
  paused = !paused
  if (paused) get('fps').textContent = '— FPS'
  last = undefined
  if (paused) sound.stopAction()
  status()
}
function cue(name, pan) {
  if (!muted && !sound.captured(motion.replay)) sound.play(name, { slot: item.slot, pan })
}
function frame(now) {
  requestAnimationFrame(frame)
  if (!ready || paused || document.hidden) return
  const dt = last == null ? 0 : Math.min(.12, (now - last) / 1000)
  last = now
  time += dt
  const age = time - start
  motion.moving += (Number(action === 'move') - motion.moving) * (1 - Math.exp(-20 * dt))
  motion.stride = motion.moving * item.speed * dt
  motion.shotAge += dt
  motion.recoil *= Math.exp(-19 * dt)
  if (action === 'equip') projectEquip(motion, Math.max(0, item.equip - age), cue)
  if (action === 'reload') {
    motion.reload = Math.max(Number.EPSILON, age / duration)
    reloadCues(item.slot, age - dt, age, cue, duration)
  }
  if (duration && age >= duration) play('idle')
  get('progress').value = duration ? age / duration : 0
  sound.sync(motion.replay, time)
  view.render(dt, time, motion, null)
  if (dt) frames++
  else {
    fpsTime = now
    frames = 0
  }
  if (now - fpsTime >= 600) {
    get('fps').textContent = Math.round(1000 * frames / (now - fpsTime)) + ' FPS'
    fpsTime = now
    frames = 0
  }
}

function trigger(next) {
  if (!ready) return
  prepareSound(item.id)
  play(next)
}
for (const b of buttons) b.onclick = () => trigger(b.dataset.action)
get('scene').onclick = () => trigger('fire')
get('pause').onclick = togglePause
get('sound').onclick = () => {
  muted = !muted
  sound.volume(muted ? 0 : .65)
  if (!muted && item) prepareSound(item.id)
  get('sound').textContent = muted ? '声音关' : '声音开'
}
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || !item) return
  const key = e.key.toLowerCase()
  const next = { s: 'idle', w: 'move', f: 'fire', e: 'equip', r: 'reload' }[key]
  if (next) trigger(next)
  else if (key === ' ') togglePause()
  else if (key === 'arrowright' || key === 'arrowleft') select(selected + (key === 'arrowright' ? 1 : -1), true)
  else return
  e.preventDefault()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ready && !paused) togglePause()
})
async function boot() {
  view = createScene(get('scene'))
  await select(ids.indexOf('vandal'), false)
}
requestAnimationFrame(frame)
boot().catch(error => {
  get('loading').textContent = '训练场载入失败，请检查 WebGL 2 支持。' + error.message
  console.error(error)
})
