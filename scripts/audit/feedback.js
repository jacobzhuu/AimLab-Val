import { createScene as oldScene } from '../../src/scene.js?previous'
import { createScene } from '../../src/scene.js'
import * as oldAim from '../../src/gameplay/handling.js?previous'
import * as aim from '../../src/gameplay/handling.js'
import { byId } from '../../src/gameplay/arsenal.js'
import { defaults, session } from '../../src/gameplay/training.js'
import { renderSkillCue as oldCue } from '../../src/sound.js?previous'
import { renderSkillCue } from '../../src/sound.js'

const get = id => document.getElementById(id)
const pressed = b => b.getAttribute('aria-pressed') === 'true'
const toggle = b => b.setAttribute('aria-pressed', String(!pressed(b)))
const time = get('time'), gap = get('gap'), chain = get('chain'), slow = get('slow')
let w = byId.sheriff
let frame, views
const count = () => pressed(chain) ? Math.min(3, w.capacity) : 1
const spacing = () => Number(gap.value) / 1000
const lead = 0.15

function draw() {
  const t = Number(time.value) / 1000 - lead
  get('ms').value = Math.round(t * 1000) + ' ms'
  for (const item of views) {
    const { view, sim, pitch } = item
    const h = sim.handling()
    const n = t < 0 ? 0 : Math.min(count(), Math.floor((t + 1e-8) / spacing()) + 1)
    for (let i = 0; i < n; i++) {
      sim.impulse(h, 2, 0, 0, () => 0.65, w)
      h.time = i === n - 1 ? Math.max(0, t - i * spacing()) : spacing()
    }
    const kick = sim.offsets(h, 0, true)
    view.camera.rotation.set(pitch + kick.pitch, kick.yaw, 0, 'YXZ')
    const motion = {
      slot: 2, weaponId: w.id, shotAge: h.time, shotGap: n > 1 ? spacing() : Infinity,
      shotLean: sim.horizontalKick(h) / 1.54, recoil: Math.exp(-19 * h.time),
      charge: 1, equipAge: Infinity, ads: 0, optical: 0, focus: 0, zoom: 1,
    }
    if (n > 0 && (n !== item.last || h.time < item.age)) view.prop.fire()
    item.last = n
    item.age = h.time
    view.project(motion)
    view.render(1 / 60, 1.25 + t, motion)
  }
}

function stop() {
  cancelAnimationFrame(frame)
  frame = 0
  get('play').textContent = '重放'
}
function play() {
  if (frame) return stop()
  let start
  function tick(now) {
    start ??= now
    time.value = Math.round((now - start) * (pressed(slow) ? 0.25 : 1))
    draw()
    if (+time.value >= +time.max) stop()
    else frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  get('play').textContent = '暂停'
}

function reset() {
  stop()
  get('spacing').hidden = !pressed(chain)
  get('delay').value = gap.value + ' ms'
  time.max = Math.round(1000 * (lead + (count() - 1) * spacing() + 0.65))
  time.value = Math.round(lead * 1000) + (w.id === 'sheriff' ? 83 : 25)
  get('status').textContent = w.name + '　·　' + count() + ' 发　·　进度 0 ms 对应第一次开火'
  for (const item of views) item.last = 0
  draw()
}

async function setup() {
  views = Array.from(document.querySelectorAll('canvas'), (canvas, i) => {
    const view = (i ? createScene : oldScene)(canvas)
    return { view, sim: i ? aim : oldAim, pitch: view.camera.rotation.x }
  })
  await Promise.all(views.map(({ view }) => view.artReady))
  const state = session('free')
  state.slot = 2
  for (const { view } of views) {
    view.resize(0)
    view.refresh(state, defaults, 'playing')
  }
  const nav = document.querySelector('nav')
  for (const id of ['sheriff', 'bandit', 'classic', 'ghost', 'shorty', 'frenzy']) {
    const button = document.createElement('button')
    button.textContent = byId[id].name
    nav.append(button)
    button.onclick = () => {
      w = byId[id]
      for (const b of nav.children) b.setAttribute('aria-pressed', String(b === button))
      gap.min = Math.ceil(1000 / w.rate)
      gap.value = gap.min
      reset()
    }
  }
  nav.firstElementChild.click()
  time.oninput = () => { stop(); draw() }
  gap.oninput = reset
  chain.onclick = () => { toggle(chain); reset() }
  slow.onclick = () => { toggle(slow); if (frame) { stop(); play() } }
  get('play').disabled = false
  get('play').onclick = play
  window.addEventListener('resize', draw)
}
setup().catch(error => { get('status').textContent = error.message; console.error(error) })

let context, voices = []
function silence() {
  for (const voice of voices) {
    voice.onended = null
    voice.stop()
  }
  voices = []
  document.querySelectorAll('.sounds button').forEach(b => {
    b.setAttribute('aria-pressed', 'false')
    b.textContent = b.textContent.replace('■', '▶')
  })
}
for (const section of document.querySelectorAll('.sounds section')) {
  const weaponId = section.dataset.id
  section.querySelectorAll('button').forEach((button, i) => {
    button.onclick = async () => {
      context ??= new AudioContext()
      if (context.state === 'suspended') await context.resume()
      const wasPlaying = pressed(button)
      silence()
      if (wasPlaying) return
      const sounds = Array.from({ length: 3 }, (_, variant) => {
        const { samples, rate } = (i ? renderSkillCue : oldCue)('pulse', { weaponId, variant })
        const buffer = context.createBuffer(1, samples.length, rate)
        buffer.copyToChannel(samples, 0)
        return buffer
      })
      const start = context.currentTime + 0.01
      for (let j = 0; j < 4; j++) {
        const voice = context.createBufferSource()
        voice.buffer = sounds[j % 3]
        voice.connect(context.destination)
        voice.start(j === 0 ? start : start + 1.15 + (j - 1) / byId[weaponId].rate)
        voices.push(voice)
      }
      button.setAttribute('aria-pressed', 'true')
      button.textContent = button.textContent.replace('▶', '■')
      voices.at(-1).onended = silence
    }
  })
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stop(); silence() }
})
