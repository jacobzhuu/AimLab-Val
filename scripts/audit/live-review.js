import { createScene } from '../../src/scene.js'
import { createSound } from '../../src/sound.js'
import { audioTakes } from '../../src/assets/first-person/audio.js'
import { presentationIds as ids } from '../../src/assets/first-person/order.js'
import { feedsIndividually } from '../../src/gameplay/training.js'
import { byId } from '../../src/gameplay/arsenal.js'
import { resetCasting } from '../../src/gameplay/actionTrack.js'
import { projectEquip, inspectDuration } from '../../src/viewmodel/equipMotion.js'
import { reloadCues, inspectCues } from '../../src/viewmodel/gestureCues.js'
import { cycleCues } from '../../src/viewmodel/cycleCues.js'
import { shotClip } from '../../src/viewmodel/shotMotion.js'

const art = import.meta.glob('../../src/art/shop/*.webp', { eager: true, query: '?inline', import: 'default' })
const get = id => document.getElementById(id)
const title = id => id[0].toUpperCase() + id.slice(1)
const names = { idle: '静止', move: '移动', fire: '开火', equip: '切入', reload: '换弹', inspect: '检视' }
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
let category, selected, redraw = false, looping = false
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
  button.onclick = () => select(i, true).catch(failed)
  get('items').append(button)
  return button
})

const slider = get('progress')
const readout = get('readout')
const atEnd = () => duration > 0 && time >= start + duration
const position = () => duration ? Math.min(1, (time - start) / duration) : 0
function status() {
  const phase = feedsIndividually(item) && action === 'reload' ? '逐发换弹'
    : feedsIndividually(item) && action === 'fire' ? '开火与回位' : names[action]
  get('status').textContent = phase + (atEnd() ? '完成' : paused ? ' · 已暂停' : '')
  get('pause').textContent = atEnd() ? '重播' : paused ? '继续' : '暂停'
  if (paused) get('fps').textContent = '— FPS'
  for (const button of buttons) button.setAttribute('aria-pressed', button.dataset.action === action)
  slider.disabled = get('loop').disabled = get('back').disabled = get('forward').disabled = !duration
  get('loop').setAttribute('aria-pressed', !!duration && looping)
  if (!duration) {
    slider.value = 0
    readout.value = paused ? '已暂停' : '连续播放'
    slider.removeAttribute('aria-valuetext')
  }
}

function prepareSound(id) {
  if (muted) return
  sound.unlock()
  sound.prepare(id)
}

function describe(i) {
  const id = ids[i]
  get('name').innerHTML = byId[id].name + '<small>' + title(id) + '</small>'
  get('index').textContent = String(i + 1).padStart(2, '0') + ' / ' + ids.length
  const audio = ['inspect', 'equip', 'reload', 'fire'].map(phase =>
    '<span>' + names[phase] + ' · ' + (audioTakes[id]?.[phase] ? '原片录音' : '项目音效') + '</span>')
  get('notes').innerHTML = '<b>三维模型　/　声音来源</b>' + audio.join('')
  choices.forEach((button, index) => button.setAttribute('aria-current', index === i))
  const nav = get('items'), button = choices[i]
  const top = button.getBoundingClientRect().top - nav.getBoundingClientRect().top
  if (top < 0 || top + button.offsetHeight > nav.clientHeight)
    nav.scrollTop += top - (nav.clientHeight - button.offsetHeight) / 2
}

async function select(index, animate) {
  const i = (index + ids.length) % ids.length
  const next = byId[ids[i]], ticket = ++revision
  // Keep a paused inspection at the same normalized pose, including when
  // crossing between the two slots with different inspection durations.
  const compare = paused && !atEnd()
  const fraction = position()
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
    equipDuration: item.equip, reloadDuration: item.refill, shotCount: 0, shotAge: Infinity,
  })
  view.project(motion)
  get('loading').hidden = true
  ready = true
  if (compare) play(action, fraction)
  else play(animate ? 'equip' : 'idle')
}

function pause(value) {
  paused = value
  last = undefined
  if (paused) sound.stopAction()
  sound.volume(paused || muted ? 0 : .65)
  status()
}

function play(next, fraction) {
  sound.stopAction()
  start = time
  action = next
  duration = 0
  const gap = motion.shotAge
  const silent = fraction !== undefined
  Object.assign(motion, {
    equipAge: Infinity, replay: null, reload: 0, inspect: 0, recoil: 0, shotAge: Infinity, seekPose: false,
  })
  if (next === 'fire') {
    const take = audioTakes[item.id]?.fire
    const tail = take ? take.end - take.start + (take.offset ?? 0) : 0
    duration = Math.max(.68, shotClip(motion, item.slot).duration, tail, feedsIndividually(item) ? 1 / item.rate : 0)
    motion.shotCount = gap <= 1.5 / item.rate ? motion.shotCount + 1 : 1
    motion.shotGap = gap
    if (!silent) view.prop.fire()
  } else if (next === 'equip') {
    motion.equipAge = 0
    view.replay(motion, next, time)
    const take = motion.replay
    duration = take ? Math.max(item.equip, take.start - time + take.duration) : item.equip
  } else if (next === 'reload') {
    duration = motion.reloadDuration = view.replay(motion, next, time) ?? item.refill
  } else if (next === 'inspect') {
    duration = inspectDuration[item.slot]
  }
  if (silent) return seek(fraction)
  pause(false)
  if (muted) return
  if (next === 'fire') sound.play('pulse', { weaponId: item.id, slot: item.slot })
  if (next === 'inspect') sound.play('inspect', { slot: item.slot })
}

function seek(fraction) {
  if (!ready) return
  const age = duration * Math.max(0, Math.min(1, fraction))
  if (action === 'fire' && age < motion.shotAge) view.prop.fire()
  time = start + age
  // Scrubbing backwards is not an interrupted action. Sample the exact
  // requested pose without a timed blend from the previous frame.
  motion.seekPose = true
  pause(true)
  redraw = true
}

function togglePause() {
  if (!ready) return
  if (atEnd()) play(action)
  else pause(!paused)
}
function cue(name, pan) {
  if (!muted && !paused && !sound.captured(motion.replay)) sound.play(name, { slot: item.slot, pan, weaponId: item.id })
}

// Sample the same normalized tracks as the game. On a seek only update the
// pose, without replaying sounds crossed while dragging the slider.
function sample(dt) {
  const age = time - start
  motion.moving += (Number(action === 'move') - motion.moving) * (1 - Math.exp(-20 * dt))
  motion.stride = motion.moving * item.speed * dt
  if (action === 'equip') {
    if (paused) motion.equipAge = age < item.equip ? age : Infinity
    else projectEquip(motion, Math.max(0, item.equip - age), cue)
  } else if (action === 'inspect') {
    motion.inspect = Math.max(Number.EPSILON, position())
    inspectCues(item.slot, (age - dt) / duration, motion.inspect, cue)
  } else if (action === 'reload') {
    motion.reload = Math.max(Number.EPSILON, position())
    reloadCues(item.slot, age - dt, age, cue, duration)
  } else if (action === 'fire') {
    motion.shotAge = age
    if (!paused && dt > 0) cycleCues(motion, age - dt, age, cue)
    motion.recoil = Math.exp(-19 * age)
  }
  if (duration) {
    slider.value = position()
    readout.value = age.toFixed(2) + '/' + duration.toFixed(2) + 's'
    slider.setAttribute('aria-valuetext', readout.value)
  }
  if (!paused) sound.sync(motion.replay, time)
  view.render(dt, time, motion, null)
  motion.seekPose = false
}

function frame(now) {
  requestAnimationFrame(frame)
  if (!ready || (paused && !redraw) || document.hidden) return
  redraw = false
  let dt = paused || last == null ? 0 : Math.min(.12, (now - last) / 1000)
  last = now
  time += dt
  if (!paused && atEnd()) {
    if (looping) play(action)
    else {
      time = start + duration
      pause(true)
    }
    dt = 0
  }
  sample(dt)
  if (!dt) {
    fpsTime = now
    frames = 0
  } else {
    frames++
    if (now - fpsTime >= 600) {
      get('fps').textContent = Math.round(1000 * frames / (now - fpsTime)) + ' FPS'
      fpsTime = now
      frames = 0
    }
  }
}

function trigger(next) {
  if (!ready) return
  if (next === action && !paused && !atEnd() && feedsIndividually(item) &&
      (next === 'reload' || (next === 'fire' && time - start < 1 / item.rate))) return
  prepareSound(item.id)
  play(next)
}
for (const button of buttons) button.onclick = () => trigger(button.dataset.action)
get('scene').onclick = () => trigger('fire')
get('pause').onclick = togglePause
get('back').onclick = () => seek(position() - 1 / (60 * duration))
get('forward').onclick = () => seek(position() + 1 / (60 * duration))
slider.oninput = () => seek(slider.valueAsNumber)
get('loop').onclick = () => {
  looping = !looping
  if (looping && atEnd()) play(action)
  else status()
}
get('sound').onclick = () => {
  muted = !muted
  sound.volume(muted || paused ? 0 : .65)
  if (!muted && item) prepareSound(item.id)
  get('sound').textContent = muted ? '声音关' : '声音开'
  get('sound').setAttribute('aria-pressed', !muted)
}
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || !item) return
  const key = e.key.toLowerCase()
  const next = { s: 'idle', w: 'move', f: 'fire', e: 'equip', r: 'reload', y: 'inspect' }[key]
  if (next) trigger(next)
  else if (key === ' ') togglePause()
  else if (e.target !== slider && (key === 'arrowright' || key === 'arrowleft')) {
    select(selected + (key === 'arrowright' ? 1 : -1), true).catch(failed)
  } else return
  e.preventDefault()
})
window.addEventListener('resize', () => { redraw = true })
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ready && !paused) togglePause()
})
function failed(error) {
  ready = false
  get('loading').hidden = false
  get('loading').textContent = '训练场载入失败，请检查 WebGL 2 支持。' + error.message
  console.error(error)
}
async function boot() {
  view = createScene(get('scene'))
  await select(ids.indexOf('vandal'), false)
}
requestAnimationFrame(frame)
boot().catch(failed)
