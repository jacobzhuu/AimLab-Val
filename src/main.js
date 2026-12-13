import './style.css'
import { floorStep } from './walk.js'
import { MathUtils as math } from 'three'
import { createScene } from './scene.js'
import { createHUD } from './hud.js'
import { createField } from './field.js'
import { createSound } from './sound.js'
import { loadLocalModel } from './imports.js'
import { setBotColor } from './bots.js'
import {
  advance,
  beginReload,
  capacity,
  defaults,
  goals,
  limits,
  refill,
  session,
  shoot,
} from './training.js'

const $ = (id) => document.getElementById(id)
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('indoor.v2.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
const save = (key, value) => {
  try {
    localStorage.setItem('indoor.v2.' + key, JSON.stringify(value))
  } catch {
    /* Private browsing may disable storage. */
  }
}
const settings = { ...defaults, ...read('settings', {}) }
const canvas = $('world')

async function boot() {
  await Promise.all([
    document.fonts.load('700 20px "Barlow Condensed"'),
    document.fonts.load('700 20px Rajdhani'),
    document.fonts.load('400 20px "Rajdhani Light"'),
  ])
  const view = createScene(canvas)
  const { camera, scene } = view
  const sound = createSound()
  const hud = createHUD(settings)
  const field = createField(scene, camera, view.worldMesh)
  const pressed = new Set()
  let phase = 'lobby',
    panel = '',
    s = session('century')
  let yaw = 0,
    pitch = 0,
    grounded = true,
    height = 0,
    dy = 0,
    crouch = 0,
    step = 0,
    clock = 0,
    last = performance.now()
  let fireHeld = false,
    aim = false,
    lastVolume = settings.volume || 55
  let touch = matchMedia('(pointer:coarse)').matches,
    locked = false,
    drag = null,
    stickX = 0,
    stickY = 0
  let record = null,
    newRecord = false,
    dirty = true
  window.addEventListener('resize', () => {
    dirty = true
  })
  const motion = { moving: 0, sprint: 0, ads: 0, airborne: 0, recoil: 0, reload: 0, charge: 1 }

  function paint() {
    dirty = true
    hud.screen(phase, panel, s, record, newRecord)
    hud.sync()
    hud.update(s)
  }
  function clearControls() {
    pressed.clear()
    fireHeld = aim = false
    drag = null
    stickX = stickY = 0
    $('aim').classList.remove('active')
    $('stick').firstElementChild.style.transform = ''
    sound.ambience(false)
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    locked = false
  }
  function home(mode = s.mode) {
    phase = 'lobby'
    panel = ''
    clearControls()
    record = null
    newRecord = false
    s = session(mode, settings.level)
    grounded = true
    height = dy = crouch = step = yaw = pitch = 0
    Object.assign(motion, {
      inspect: 0,
      moving: 0,
      sprint: 0,
      ads: 0,
      recoil: 0,
      reload: 0,
      airborne: 0,
      charge: 1,
    })
    camera.position.set(0, 1.66, 12)
    camera.rotation.set(0, 0, 0, 'YXZ')
    motion.ads = 1
    field.reset(goals[mode] ? 'free' : mode)
    paint()
  }
  function settingsChanged(key) {
    if (settings.unlimited) {
      s.ammo = capacity
      s.reload = 0
    }
    if (phase === 'paused' && settings.unlimited) s.usedUnlimited = true
    dirty = true
    if (!key || key === 'quality') view.resize(settings.quality)
    if (phase === 'paused' && s.initialArmor !== settings.armor) s.changedArmor = true
    s.armor = settings.armor
    motion.left = settings.left
    view.prop.setIvory(!!settings.ivory)
    setBotColor(settings.outline ? 'red' : 'yellow')
    sound.volume(settings.volume * 0.01)
    if (settings.volume) lastVolume = settings.volume
    save('settings', settings)
    hud.sync()
    hud.update(s)
  }
  function fallback() {
    if (phase === 'playing' && !locked && !touch) hud.toast('拖动转向 · 单击射击 · 长按 F 连发')
  }
  function start(reset = false) {
    if (reset) home()
    if (phase === 'lobby') {
      if (goals[s.mode]) field.reset(s.mode)
      s.level = settings.level
      s.initialArmor = settings.armor
      s.usedUnlimited = settings.unlimited
    }
    s.armor = settings.armor
    phase = 'playing'
    canvas.style.cursor = ''
    panel = ''
    paint()
    canvas.focus({ preventScroll: true })
    if (!touch) {
      try {
        if (canvas.requestPointerLock) canvas.requestPointerLock()?.catch(fallback)
        else fallback()
      } catch {
        fallback()
      }
    }
    sound.unlock()
    sound.ambience(true)
    sound.play('start')
    last = performance.now()
  }
  function pause(which = 'pause') {
    if (phase !== 'playing') return
    phase = 'paused'
    panel = which
    clearControls()
    sound.play('pause')
    paint()
  }
  function finish() {
    if (phase !== 'playing' && phase !== 'paused') return
    phase = 'done'
    panel = 'result'
    clearControls()
    sound.play('end')
    if (s.finished && !s.changedArmor) {
      const name =
        'best.' + s.mode + '.' + (s.mode === 'reflex' ? s.level : 0) + '.' + Number(s.usedUnlimited)
      const k = name + '.' + Number(s.armor)
      const timed = !!goals[s.mode]
      const value = timed ? s.elapsed : s.kills
      const best = read(k, timed ? Infinity : 0)
      newRecord = timed ? value < best : value > best
      const score = newRecord ? value : best
      record = timed ? score.toFixed(2) + ' 秒' : score + ' 击破'
      if (newRecord) save(k, score)
    }
    paint()
  }
  function back() {
    if (panel === 'pause') start()
    else if (panel === 'result') home()
    else {
      panel = phase === 'paused' ? 'pause' : phase === 'done' ? 'result' : ''
      paint()
    }
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement)
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
      else
        await (
          document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen
        ).call(document.documentElement)
    } catch {
      hud.toast('当前浏览器不支持全屏')
    }
  }
  function open(which) {
    if (phase === 'playing') pause(which)
    else {
      panel = which
      paint()
    }
  }
  function modelChange(role, model, filename) {
    if (role === 'bot') field.setBot(model)
    else {
      if (role === 'map') {
        field.setMap(model)
        camera.position.set(0, 1.66, 12)
        camera.rotation.set(0, 0, 0, 'YXZ')
        height = dy = crouch = yaw = pitch = 0
        grounded = true
      }
      view.replace(role, model)
    }
    hud.imported[role] = filename
    hud.sync()
    dirty = true
  }
  $('app').addEventListener('change', async (e) => {
    const role = e.target.dataset.file,
      file = e.target.files?.[0]
    if (!role || !file) return
    const status = $('assetMessage')
    status.textContent = '正在读取本地模型…'
    e.target.disabled = true
    try {
      const model = await loadLocalModel(file, role)
      modelChange(role, model, file.name)
      status.textContent = '已应用 ' + file.name
    } catch (error) {
      status.textContent = error.message
    } finally {
      e.target.value = ''
      e.target.disabled = false
    }
  })
  function terminal(command) {
    if (!command) return false
    if (command === 'start') {
      if (phase === 'playing') {
        s = session(s.mode, settings.level)
        s.usedUnlimited = settings.unlimited
        s.initialArmor = s.armor = settings.armor
        field.reset(s.mode)
        fireHeld = false
        pressed.delete('KeyF')
        sound.play('start')
        last = performance.now()
      } else start()
    } else if (command === 'faster' || command === 'slower') {
      settings.sensitivity = math.clamp(
        Math.round(20 * settings.sensitivity + (command === 'faster' ? 1 : -1)) / 20,
        0.1,
        3,
      )
      settingsChanged('sensitivity')
      sound.unlock()
      sound.play('click')
    } else open(command)
    return true
  }
  function deskAt(e) {
    const rect = canvas.getBoundingClientRect()
    return view.target({
      x: (2 * (e.clientX - rect.left)) / rect.width - 1,
      y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
    })
  }
  canvas.addEventListener('pointermove', (e) => {
    if (phase === 'lobby') canvas.style.cursor = deskAt(e) ? 'pointer' : 'crosshair'
  })
  const actions = {
    start: () => start(),
    resume: () => start(),
    retry: () => start(true),
    home: () => home(),
    back,
    full: fullscreen,
    pause: () => pause(),
    finish,
    settings: () => open('settings'),
    equipment: () => open('equipment'),
    equip: () => open('equipment'),
    mode: () => open('mode'),
    help: () => open(phase === 'playing' ? 'pause' : 'settings'),
    sound: () => {
      settings.volume = settings.volume ? 0 : lastVolume
      settingsChanged('volume')
      sound.play('click')
    },
    defaults: () => {
      Object.assign(settings, defaults)
      settingsChanged()
    },
  }
  $('app').addEventListener('click', (e) => {
    const el = e.target.closest('button')
    if (!el) {
      if (e.target === $('modal')) back()
      return
    }
    sound.unlock()
    const { action, mode, setting, value } = el.dataset
    if (
      !['fire', 'aim', 'reload', 'jump', 'start', 'retry', 'resume', 'sound', 'pause', 'finish'].includes(
        action,
      )
    )
      sound.play('click')
    if (el.dataset.clear) {
      modelChange(el.dataset.clear, null, '')
      $('assetMessage').textContent = '已还原内置模型'
    } else if (mode) home(mode)
    else if (setting) {
      settings[setting] = setting === 'unlimited' ? Boolean(+value) : +value
      settingsChanged(setting)
    } else if (Object.hasOwn(actions, action)) actions[action]()
  })
  $('app').addEventListener('input', (e) => {
    const key = e.target.dataset.slider
    if (key) {
      settings[key] = e.target.valueAsNumber
      settingsChanged(key)
    }
  })
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      if (phase !== 'playing') {
        document.exitPointerLock()
        return
      }
      locked = true
      drag = null
    } else if (locked) {
      locked = false
      pause()
    }
  })
  document.addEventListener('pointerlockerror', fallback)
  window.addEventListener('blur', () => pause())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return
    const k = e.code
    if (k === 'Escape') {
      if (e.repeat) return
      if (phase === 'playing') pause()
      else if (panel) back()
      return
    }
    if (panel) {
      if (k === 'Tab') {
        const focus = [...$('dialog').querySelectorAll('button,input')]
        if (e.shiftKey && document.activeElement === focus[0]) {
          e.preventDefault()
          focus.at(-1).focus()
        } else if (!e.shiftKey && document.activeElement === focus.at(-1)) {
          e.preventDefault()
          focus[0].focus()
        }
      }
      return
    }
    if (e.repeat) return
    if (k === 'F2' || k === 'F3') {
      e.preventDefault()
      open(k === 'F2' ? 'equipment' : 'mode')
      return
    }
    if (k === 'KeyM' || k === 'KeyO') {
      const which = k === 'KeyM' ? 'mode' : 'settings'
      if (phase === 'playing') pause(which)
      else actions[which]()
      return
    }
    if (phase === 'lobby' && (k === 'Enter' || k === 'Space') && !e.target.closest('button')) {
      e.preventDefault()
      start()
      return
    }
    if (phase !== 'playing') return
    if (k === 'KeyP') {
      pause()
      return
    }
    if (k === 'Space') {
      e.preventDefault()
      jump()
    }
    if (k === 'KeyY' && !s.reload) motion.inspect = 0.001
    if (k === 'KeyR') reload()
    if (k === 'KeyF') fire()
    if (k === 'Tab') e.preventDefault()
    pressed.add(k)
  })
  window.addEventListener('keyup', (e) => pressed.delete(e.code))
  function look(dx, dy, isTouch = false) {
    const scale = (isTouch ? 0.0041 : 0.00185) * settings.sensitivity * (1 - 0.38 * motion.ads)
    yaw -= dx * scale
    pitch = math.clamp(pitch - dy * scale, -1.46, 1.46)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
  }
  function jump() {
    if (grounded && crouch < 0.5) {
      grounded = false
      dy = 5.55
      sound.play('jump')
    }
  }
  function reload() {
    if (beginReload(s, settings.unlimited)) sound.play('reload')
  }
  function fire() {
    if (phase !== 'playing' || s.cooldown > 0 || s.reload > 0) return
    if (terminal(view.target({ x: 0, y: 0 }))) {
      s.cooldown = 0.28
      return
    }
    const hit = field.cast()
    const result = shoot(s, hit?.object.userData.bot, hit?.object.userData.zone, settings.unlimited)
    if (!result) return
    motion.inspect = 0
    motion.recoil = 1
    view.prop.fire()
    sound.play('pulse')
    if (!result.hit) field.miss()
    if (result.hit) {
      field.impact(hit, result.down)
      sound.play(result.head ? 'head' : 'hit')
      if (result.down) sound.play('down')
      hud.feedback(result, s.combo)
    }
    hud.update(s)
  }
  document.addEventListener('mousemove', (e) => {
    if (phase === 'playing' && locked) look(e.movementX, e.movementY)
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  // Mouse events report each button independently, even while the other is held.
  canvas.addEventListener('mousedown', (e) => {
    if (e.sourceCapabilities?.firesTouchEvents) return
    if (phase === 'lobby' && e.button === 0) {
      touch = false
      if (!terminal(deskAt(e))) start()
      return
    }
    if (phase !== 'playing') return
    if (e.button === 2) {
      aim = settings.toggleADS ? !aim : true
      return
    }
    if (e.button !== 0) return
    if (locked) {
      fireHeld = true
      fire()
    } else {
      drag = { id: 'mouse', x: e.clientX, y: e.clientY, distance: 0 }
    }
  })
  function dragLook(e, id) {
    if (drag?.id !== id || phase !== 'playing' || locked) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.distance += Math.hypot(dx, dy)
    look(dx, dy, id !== 'mouse')
    drag.x = e.clientX
    drag.y = e.clientY
  }
  window.addEventListener('mousemove', (e) => dragLook(e, 'mouse'))
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2 && !settings.toggleADS) aim = false
    if (e.button !== 0) return
    fireHeld = false
    if (drag?.id === 'mouse') {
      if (drag.distance < 5) fire()
      drag = null
    }
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return
    e.preventDefault()
    if (phase === 'lobby') {
      touch = true
      if (!terminal(deskAt(e))) start()
      return
    }
    if (phase !== 'playing') return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
  })
  canvas.addEventListener('pointermove', (e) => dragLook(e, e.pointerId))
  canvas.addEventListener('pointerup', (e) => {
    if (drag?.id === e.pointerId) {
      if (drag.distance < 5) fire()
      drag = null
    }
  })
  canvas.addEventListener('pointercancel', (e) => {
    if (drag?.id === e.pointerId) drag = null
  })
  for (const action of ['aim', 'fire', 'reload', 'jump', 'stick']) {
    const el = $(action)
    el.addEventListener('pointerdown', (e) => {
      if (phase !== 'playing') return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      if (action === 'aim') {
        aim = !aim
        el.classList.toggle('active', aim)
      }
      if (action === 'fire') {
        fireHeld = true
        fire()
      }
      if (action === 'reload') reload()
      if (action === 'jump') jump()
      if (action === 'stick') moveStick(e)
    })
    function moveStick(e) {
      const r = el.getBoundingClientRect()
      const dx = e.clientX - r.left - r.width * 0.5,
        dy = e.clientY - r.top - r.height * 0.5
      const limit = Math.max(35, Math.hypot(dx, dy))
      stickX = dx / limit
      stickY = -dy / limit
      el.firstElementChild.style.transform = 'translate(' + stickX * 33 + 'px,' + -stickY * 33 + 'px)'
    }
    if (action === 'stick')
      el.addEventListener('pointermove', (e) => {
        if (el.hasPointerCapture(e.pointerId)) moveStick(e)
      })
    el.addEventListener('lostpointercapture', () => {
      if (action === 'fire') fireHeld = false
      if (action === 'stick') {
        stickX = stickY = 0
        el.firstElementChild.style.transform = ''
      }
    })
  }

  function move(dt) {
    const key = (k) => (pressed.has(k) ? 1 : 0)
    const right = key('KeyD') - key('KeyA') + stickX
    const forward = key('KeyW') - key('KeyS') + stickY
    const length = Math.hypot(right, forward)
    const ducking = key('KeyC')
    const sprinting = (key('ShiftLeft') || key('ShiftRight')) && length && !aim && !ducking && !fireHeld
    crouch = math.damp(crouch, ducking, 16, dt)
    motion.ads = math.damp(motion.ads, aim && !s.reload ? 1 : 0, 20, dt)
    motion.moving = math.damp(motion.moving, Math.min(1, length), 12, dt)
    motion.sprint = math.damp(motion.sprint, sprinting ? 1 : 0, 11, dt)
    const dist = ((ducking ? 2.15 : aim ? 3.1 : sprinting ? 7.2 : 4.85) * dt) / Math.max(1, length)
    const p = camera.position
    const oldX = p.x,
      oldZ = p.z
    const next = floorStep(
      p.x + (right * Math.cos(yaw) - forward * Math.sin(yaw)) * dist,
      p.z - (forward * Math.cos(yaw) + right * Math.sin(yaw)) * dist,
      oldX,
      oldZ,
      height,
      s.mode === 'free' && !hud.imported.map,
    )
    p.x = next.x
    p.z = next.z
    if (!grounded || height > next.floor + 0.001) {
      grounded = false
      height += dy * dt
      dy -= 16 * dt
      if (height <= next.floor && dy <= 0) {
        height = next.floor
        dy = 0
        grounded = true
        sound.play('land')
      }
    } else {
      height = next.floor
      step += Math.hypot(p.x - oldX, p.z - oldZ)
      if (step > 1.9) {
        sound.play('step')
        step = 0
      }
    }
    motion.airborne = math.damp(motion.airborne, grounded ? 0 : 1, 13, dt)
    p.y = 1.66 + height - crouch * 0.61
  }
  let fpsFrames = 0,
    fpsSince = performance.now()
  function frame(now) {
    requestAnimationFrame(frame)
    const delta = Math.max(0, (now - last) / 1000)
    if (phase === 'lobby' && delta < 1 / 45) return
    if (panel && !dirty) {
      fpsSince = now
      fpsFrames = 0
      return
    }
    dirty = false
    if (!panel) {
      fpsFrames++
      if (now - fpsSince > 640) {
        $('fps').textContent = Math.max(1, Math.round((fpsFrames * 1000) / (now - fpsSince)))
        fpsSince = now
        fpsFrames = 0
      }
    } else {
      fpsSince = now
      fpsFrames = 0
    }
    last = now
    const dt = Math.min(0.06, delta)
    if (phase === 'playing') {
      const prevReload = s.reload,
        prevTime = Math.floor(s.elapsed)
      const event = advance(s, delta)
      if (event === 'end') {
        finish()
        return
      }
      if (event === 'spawn') field.spawn()
      if (event === 'expired') {
        field.expire()
        sound.play('last')
      }
      if (prevReload && !s.reload) sound.play('ready')
      if (limits[s.mode] && Math.floor(s.elapsed) !== prevTime && s.elapsed >= limits[s.mode] - 5)
        sound.play('last')
      if (!s.ammo && !s.cooldown) reload()
      move(dt)

      if (motion.inspect) motion.inspect += dt / 1.7
      if (motion.inspect >= 1 || aim || s.reload) motion.inspect = 0
      motion.reload = s.reload ? 1 - s.reload / refill : 0
      motion.charge = s.ammo / capacity
      hud.update(s)
    }
    const sim = phase === 'playing' || phase === 'lobby' ? dt : 0
    clock += sim
    motion.recoil = math.damp(motion.recoil, 0, 19, sim)
    field.update(sim, clock, s.elapsed)
    if (phase === 'playing' && (fireHeld || pressed.has('KeyF'))) {
      fire()
      motion.charge = s.ammo / capacity
    }
    if (phase === 'playing') view.target({ x: 0, y: 0 })
    const scoped = math.smoothstep(motion.ads, 0.56, 0.95)
    $('brackets').style.opacity = scoped
    $('crosshair').style.opacity = 1 - scoped
    view.refresh(s, settings, phase)
    view.render(sim, clock, motion)
  }
  settingsChanged()
  home()
  frame(performance.now() + 34)
  $('loading').remove()
}

boot().catch((error) => {
  console.error(error)
  $('loading').innerHTML =
    '<div><strong>RANGE</strong> <i>02</i><p>无法加载三维场景，请在启用 WebGL 2 的浏览器中打开。</p><button class="action primary" style="width:100%">重新加载</button></div>'
  $('loading').querySelector('button').onclick = () => location.reload()
})
