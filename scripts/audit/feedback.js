import { createScene as oldScene } from '../../src/scene.js?previous'
import { createScene } from '../../src/scene.js'
import * as oldAim from '../../src/gameplay/handling.js?previous'
import * as aim from '../../src/gameplay/handling.js'
import * as oldGame from '../../src/gameplay/training.js?previous'
import * as game from '../../src/gameplay/training.js'
import * as oldSight from '../../src/gameplay/sights.js?previous'
import * as sight from '../../src/gameplay/sights.js'
import { sightState as oldReticle } from '../../src/ui/reticle.js?previous'
import { sightState } from '../../src/ui/reticle.js'
import { byId } from '../../src/gameplay/arsenal.js'
import { renderSkillCue as oldCue } from '../../src/sound.js?previous'
import { renderSkillCue } from '../../src/sound.js'

const versions = [
  { scene: oldScene, sim: oldAim, game: oldGame, sight: oldSight, reticle: oldReticle, cue: oldCue },
  { scene: createScene, sim: aim, game, sight, reticle: sightState, cue: renderSkillCue },
]
const models = __LONG__
  ? ['marshal', 'outlaw', 'operator', 'ares', 'odin']
  : ['sheriff', 'bandit', 'classic', 'ghost', 'shorty', 'frenzy']
const get = id => document.getElementById(id)
const pressed = b => b.getAttribute('aria-pressed') === 'true'
const toggle = b => b.setAttribute('aria-pressed', String(!pressed(b)))
const time = get('time'), gap = get('gap'), chain = get('chain'), slow = get('slow'), scope = get('scope')
let w = byId[models[0]]
let frame, views, paused = false
const heavy = () => w.category === 'heavy'
const count = () => !pressed(chain) ? 1 : heavy() ? +gap.value : Math.min(__LONG__ ? 2 : 3, w.capacity)
const lead = () => pressed(scope) ? 0.45 : 0.15

// Cache snapshots at the exact deadlines used by each revision. Seeking to
// a time within a cycle only advances the last snapshot and never integrates
// a partial or a previously rendered frame a second time.
function timeline(version, id, count, scoped, minGap = 0) {
  const { game, sim, sight } = version
  const s = game.session('free', 1, [id, id])
  if (s.loadout[1].id === id) game.switchSlot(s, 2)
  game.advance(s, s.cooldown)
  const w = game.equipped(s)
  const h = sim.handling()
  const m = {
    slot: w.slot, weaponId: id, shotAge: Infinity, shotGap: Infinity, shotCount: 0, shotLean: 0,
    ads: 0, optical: 0, crouch: 0, focus: 0, zoom: w.zoom, sniper: w.category === 'sniper',
    charge: 1, equipAge: Infinity,
  }
  function step(s, h, m, dt) {
    const delay = sight.sightDelay(w, s, m, 0, 0)
    game.advance(s, dt)
    h.time += dt
    m.shotAge += dt
    sight.advanceSight(h, m, w, scoped, delay, dt)
  }
  const shots = []
  const save = t => ({ t, h: { ...h }, m: { ...m }, s: { ...s } })
  const start = save(-lead())
  step(s, h, m, -start.t)
  let at = 0
  for (let i = 0; i < count; i++) {
    if (!game.spendRound(s, true, m.ads)) throw Error('回放时间与游戏冷却时间冲突')
    sim.impulse(h, w.slot, m.ads, 0, () => 0.65, w)
    m.shotGap = m.shotAge
    m.shotAge = 0
    m.shotCount = m.shotGap <= 1.5 / w.rate ? m.shotCount + 1 : 1
    m.shotLean = sim.horizontalKick(h) / 1.54
    if (version === versions[1]) sight.afterShotSight(h, m, w, s)
    shots.push(save(at))
    const wait = Math.max(s.cooldown, minGap)
    at += wait
    step(s, h, m, wait)
  }
  const last = shots.at(-1)
  return {
    times: shots.map(shot => shot.t),
    end: last.t + (__LONG__ ? Math.max(0.9, last.s.cooldown + 0.15) : 0.65),
    sample(t) {
      let n = shots.length
      while (n && shots[n - 1].t > t + 1e-9) n--
      const shot = n ? shots[n - 1] : start
      const h = { ...shot.h }, motion = { ...shot.m }
      step({ ...shot.s }, h, motion, Math.max(0, t - shot.t))
      motion.recoil = Math.exp(-19 * h.time)
      return { n, h, motion }
    },
  }
}

function draw() {
  const t = +time.value / 1000 - lead()
  get('ms').value = Math.round(t * 1000) + ' ms'
  for (const item of views) {
    const { view, sim, pitch, lens, brackets, dot } = item
    const { n, h, motion } = item.track.sample(t)
    const kick = sim.offsets(h, motion.ads, true)
    view.camera.rotation.set(pitch + kick.pitch, kick.yaw, 0, 'YXZ')
    if (n && (n !== item.last || h.time < item.age)) view.prop.fire()
    item.last = n
    item.age = h.time
    view.project(motion)
    view.render(1 / 60, 1.25 + t, motion)
    if (__LONG__) {
      const error = sim.dispersion(h, motion, true, w.speed, true, w)
      const state = item.reticle(w, motion, error, view.camera, game.defaults, dot.parentElement.clientHeight)
      lens.hidden = !state.lens
      lens.style.opacity = state.lens
      lens.classList.toggle('ready', state.ready)
      brackets.hidden = !state.frame
      brackets.style.opacity = state.frame
      dot.style.opacity = 1 - state.lens
    }
  }
}

function stop(pause = false) {
  cancelAnimationFrame(frame)
  frame = 0
  paused = pause
  get('play').textContent = paused ? '继续' : '重放'
}
function play() {
  if (frame) return stop(true)
  const offset = paused ? +time.value : 0
  let start
  function tick(now) {
    start ??= now
    time.value = Math.round(offset + (now - start) * (pressed(slow) ? 0.25 : 1))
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
  // At the left stop take each build's exact clock, including fractional ms.
  const minGap = heavy() || +gap.value === +gap.min ? 0 : gap.value / 1000
  for (const [i, item] of views.entries()) {
    item.track = timeline(versions[i], w.id, count(), pressed(scope), minGap)
    item.last = 0
  }
  if (pressed(chain)) {
    const ms = Math.round(views[1].track.times[1] * 10000) / 10
    get('delay').value = heavy() ? gap.value + ' 发' : ms + ' ms'
  }
  time.max = Math.ceil(1000 * (lead() + Math.max(...views.map(item => item.track.end))))
  const initial = { sheriff: 83, marshal: 47, outlaw: 43, operator: 175, ares: 105, odin: 110 }
  time.value = Math.round(lead() * 1000) + (initial[w.id] ?? 25)
  get('status').textContent = w.name + '　·　' + count() + ' 发　·　进度 0 ms 对应第一次开火' +
    (pressed(scope) ? '　·　持续按住瞄准' : '')
  draw()
}

function select() {
  chain.textContent = heavy() ? '持续开火' : '连续点射'
  get('knob').textContent = heavy() ? '连发数' : '间隔'
  gap.min = heavy() ? 2 : Math.ceil(1000 / (pressed(scope) ? w.adsRate : w.rate))
  gap.max = heavy() ? 30 : __LONG__ ? +gap.min + 600 : 600
  gap.value = heavy() ? 16 : gap.min
  reset()
}

async function setup() {
  views = Array.from(document.querySelectorAll('canvas'), (canvas, i) => {
    const version = versions[i]
    const view = version.scene(canvas)
    const find = name => canvas.parentElement.querySelector(name)
    return { view, sim: version.sim, reticle: version.reticle, pitch: view.camera.rotation.x,
      lens: find('.lens'), brackets: find('.frame'), dot: find('.dot') }
  })
  await Promise.all(views.map(({ view }) => view.artReady))
  for (const { view } of views) {
    view.resize(0)
    view.refresh(game.session('free'), game.defaults, 'playing')
  }
  const nav = document.querySelector('nav')
  for (const id of models) {
    const button = document.createElement('button')
    button.textContent = byId[id].name
    nav.append(button)
    button.onclick = () => {
      w = byId[id]
      for (const b of nav.children) b.setAttribute('aria-pressed', String(b === button))
      select()
    }
  }
  scope.hidden = !__LONG__
  if (__LONG__) toggle(slow)
  nav.firstElementChild.click()
  time.oninput = () => { stop(+time.value < +time.max); draw() }
  gap.oninput = reset
  chain.onclick = () => { toggle(chain); reset() }
  scope.onclick = () => { silence(); toggle(scope); select() }
  slow.onclick = () => { toggle(slow); if (frame) { stop(true); play() } }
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

const rack = document.querySelector('.sounds')
if (__LONG__) {
  rack.classList.add('five')
  get('audioNote').textContent = '先播单发，再播连发。选中款式的试听跟随上方间隔或连发数，使用合成干声。'
}
for (const weaponId of __LONG__ ? models : ['guardian', 'phantom']) {
  const section = document.createElement('section')
  section.innerHTML = '<b>' + byId[weaponId].name + '</b><button>▶ 旧版</button><button>▶ 新版</button>'
  rack.append(section)
  section.querySelectorAll('button').forEach((button, i) => {
    const version = versions[i]
    let sounds
    button.onclick = async () => {
      context ??= new AudioContext()
      if (context.state === 'suspended') await context.resume()
      const wasPlaying = pressed(button)
      silence()
      if (wasPlaying) return
      sounds ??= Array.from({ length: 3 }, (_, variant) => {
        const { samples, rate } = version.cue('pulse', { weaponId, variant })
        const buffer = context.createBuffer(1, samples.length, rate)
        buffer.copyToChannel(samples, 0)
        return buffer
      })
      const start = context.currentTime + 0.01
      const gun = byId[weaponId]
      const repeat = !__LONG__ ? 3 : gun.category === 'heavy' ? 16 : 2
      const follow = __LONG__ && weaponId === w.id && pressed(chain)
      const { times } = follow ? views[i].track : timeline(version, weaponId, repeat, pressed(scope))
      const rest = gun.category === 'sniper' ? 2 : 1.15
      for (const [j, t] of [0, ...times.map(t => t + rest)].entries()) {
        const voice = context.createBufferSource()
        voice.buffer = sounds[j % 3]
        voice.connect(context.destination)
        voice.start(start + t)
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
