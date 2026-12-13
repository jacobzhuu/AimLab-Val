import './style.css'
import { createClouds } from './wind.js'
import { floorStep, surfaceAt } from './walk.js'
import { createBoard } from './board.js'
import { drawMap } from './map.js'
import { createMarker } from './marker.js'
import {
  turnScale,
  velocity,
  speed,
  errorRadius,
  trigger,
  skills,
  recover,
  dashStep,
  onBreak,
  expend,
  dashWindow,
  skillState,
} from './controller.js'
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
  switchSlot,
  devices,
  practice,
  defaults,
  goals,
  limits,
  refill,
  session,
  shoot,
  registerHit,
} from './training.js'

const $ = (id) => document.getElementById(id)
const read = (key, fallback) => {
  try {
    const current = localStorage.getItem('indoor.v5.' + key)
    const previous =
      key === 'settings' && current === null ? localStorage.getItem('indoor.v4.settings') : null
    return JSON.parse(current ?? previous) ?? fallback
  } catch {
    return fallback
  }
}
const save = (key, value) => {
  try {
    localStorage.setItem('indoor.v5.' + key, JSON.stringify(value))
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
  const clouds = createClouds(scene, camera, field.trace)
  const board = createBoard(view.worldMesh)
  const marker = createMarker(scene, view.prop)
  const pressed = new Set()
  const freeMode = () => (settings.strafe ? 'move' : 'free')
  const skillsNow = skillState()
  let vx = 0,
    vz = 0,
    stepSide = 1,
    checkpoint = 0,
    report = null
  let swapTime = 0,
    castTime = 0,
    swingTime = 0,
    swingSide = 1,
    volleyTime = 0,
    hover = '',
    edgeX = 0,
    edgeY = 0
  let fallbackNotice = false,
    mouseInside = false,
    pendingLock = false
  let surface = surfaceAt(0, 10.34)
  const motion = {
    moving: 0,
    sprint: 0,
    ads: 0,
    airborne: 0,
    recoil: 0,
    reload: 0,
    charge: 1,
    slot: 1,
    storm: 0,
    blades: 0,
    swing: 0,
    heavy: false,
    wind: 0,
    focus: 0,
    swap: 0,
    ability: 0,
    swayX: 0,
    swayY: 0,
    crouch: 0,
    burst: 0,
  }
  let phase = 'lobby',
    panel = '',
    s = session(freeMode(), settings.level)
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
  function paint() {
    dirty = true
    hud.screen(phase, panel, s, record, newRecord, report)
    hud.sync()
    hud.update(s, skillsNow)
    if (panel === 'loadout') {
      view.preview?.(document.querySelectorAll('[data-preview]'))
      for (const b of $('dialog').querySelectorAll('[data-slot]')) {
        if (marker.missing(+b.dataset.slot)) b.lastElementChild.textContent = '取回'
      }
    }
    if (panel === 'map') drawMap($('mapView'), camera, field.obstacles(), !!hud.imported.map)
  }
  function clearControls() {
    pressed.clear()
    clouds.release()
    fireHeld = aim = false
    drag = null
    stickX = stickY = edgeX = edgeY = 0
    mouseInside = false
    $('aim').classList.remove('active')
    $('stick').firstElementChild.style.transform = ''
    $('app').classList.remove('stats-open')
    canvas.style.cursor = ''
    sound.ambience(false)
    locked = false
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }
  function returnDesk() {
    grounded = true
    skillsNow.dash = skillsNow.lift = 0
    height = dy = crouch = step = yaw = pitch = vx = vz = 0
    surface = surfaceAt(0, 10.34)
    camera.position.set(0, 1.66, hud.imported.map ? 12 : 10.34)
    camera.rotation.set(0, 0, 0, 'YXZ')
    edgeX = edgeY = 0
    Object.assign(motion, { moving: 0, ads: 0, recoil: 0, airborne: 0, swayX: 0, swayY: 0 })
  }
  function reset(mode, reposition = false) {
    if (
      reposition ||
      (!practice(mode) &&
        (camera.position.z > 16 ||
          camera.position.z < 9.79 ||
          Math.abs(camera.position.x) > 9.85 ||
          height > 0.1))
    )
      returnDesk()
    report = record = null
    hover = ''
    newRecord = false
    marker.reset()
    const slot = s.slot
    s = session(mode, settings.level)
    switchSlot(s, slot)
    s.cooldown = 0
    s.initialArmor = s.armor = settings.armor
    s.usedUnlimited = settings.unlimited
    s.strafe = !!settings.strafe
    s.error = settings.error
    Object.assign(skillsNow, skillState())
    fireHeld = aim = false
    $('aim').classList.remove('active')
    clouds.clear()
    swapTime = castTime = swingTime = volleyTime = 0
    Object.assign(motion, { slot: s.slot, storm: 0, blades: 0, swing: 0, wind: 0, volley: 0 })
    Object.assign(motion, { inspect: 0, burst: 0, reload: 0, charge: 1, swap: 0, ability: 0, focus: 0 })
    field.reset(mode, { count: settings.count, strafe: !!settings.strafe })
    last = performance.now()
    paint()
  }
  function home() {
    clearControls()
    phase = 'lobby'
    switchSlot(s, 1)
    motion.slot = 1
    $('inputState').textContent = ''
    fallbackNotice = false
    panel = ''
    checkpoint = 0
    board.reset()
    reset(freeMode(), true)
  }
  function settingsChanged(key) {
    if (settings.unlimited) {
      s.charges = devices.map((d) => d.capacity)
      s.reserve = devices.map((d) => d.capacity * 2)
      s.ammo = s.capacity
      s.reload = 0
    }
    if (phase === 'paused' && settings.unlimited) s.usedUnlimited = true
    dirty = true
    if (!key || key === 'quality') view.resize(settings.quality)
    if (phase === 'lobby') {
      s.initialArmor = settings.armor
      s.error = settings.error
      s.usedUnlimited = settings.unlimited
    }
    if (phase === 'paused' && s.initialArmor !== settings.armor) s.unranked = true
    s.armor = settings.armor
    if (phase === 'paused' && s.error !== settings.error) s.unranked = true
    if (key === 'autoSkills' && phase === 'paused') s.unranked = true
    motion.left = settings.left
    view.prop.setIvory(settings.ivory)
    if (key === 'ivory') view.preview(document.querySelectorAll('[data-preview]'))
    setBotColor(['yellow', 'red', 'violet'][settings.outline])
    sound.volume(settings.volume * 0.01)
    if (settings.volume) lastVolume = settings.volume
    save('settings', settings)
    if ((!key || key === 'count' || key === 'strafe') && practice(s.mode)) {
      s.mode = freeMode()
      report = null
      field.reset(s.mode, { count: settings.count, strafe: !!settings.strafe })
    }
    hud.sync()
    hud.update(s, skillsNow)
  }
  function fallback() {
    if (phase !== 'playing' || locked || touch) return
    $('inputState').textContent = '边缘转向'
    if (fallbackNotice) return
    fallbackNotice = true
    hud.toast('鼠标移到边缘可连续转向 · 方向键微调 · L 重试锁定')
  }
  async function lock() {
    if (locked || touch || pendingLock) return
    pendingLock = true
    try {
      if (!canvas.requestPointerLock) return fallback()
      try {
        await canvas.requestPointerLock({ unadjustedMovement: true })
      } catch {
        await canvas.requestPointerLock()
      }
      setTimeout(fallback, 350)
    } catch {
      fallback()
    } finally {
      pendingLock = false
    }
  }
  function start() {
    const fresh = phase === 'lobby'
    phase = 'playing'
    canvas.style.cursor = 'none'
    panel = ''
    paint()
    canvas.focus({ preventScroll: true })
    lock()
    sound.unlock()
    sound.ambience(true, surface.outdoor)
    if (fresh) sound.play('start')
    last = performance.now()
  }
  function begin(mode) {
    panel = ''
    reset(mode)
    if (phase !== 'playing') start()
    else sound.play('start')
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
    if (!s.finished || report) return
    sound.play('end')
    if (!s.unranked && !hud.imported.map && !hud.imported.bot) {
      const k = [
        'best',
        s.mode,
        s.level,
        Number(s.usedUnlimited),
        Number(s.armor),
        Number(s.strafe),
        s.error,
        settings.autoSkills,
      ].join('.')
      const timed = !!goals[s.mode]
      const value = timed ? s.elapsed : s.kills
      const best = read(k, timed ? Infinity : 0)
      newRecord = timed ? value < best : value > best
      const score = newRecord ? value : best
      record = timed ? score.toFixed(2) + ' 秒' : score + ' 击破'
      if (newRecord) save(k, score)
    }
    report = s
    const ended = s
    s = session('free', settings.level)
    s.armor = s.initialArmor = settings.armor
    for (const k of ['slot', 'capacity', 'charges', 'reserve', 'ammo', 'reload', 'cooldown']) s[k] = ended[k]
    field.expire()
    fireHeld = false
    hud.toast('挑战完成 · ' + ended.kills + ' 击破' + (newRecord ? ' · 新纪录' : '') + '　Tab 查看成绩')
    paint()
  }
  function back() {
    if (phase === 'paused') start()
    else {
      panel = ''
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
    if (role === 'bot') {
      field.setBot(model)
      s.unranked = true
    } else {
      if (role === 'map') {
        clouds.clear()
        field.setMap(model)
        hud.imported.map = filename
        returnDesk()
        marker.reset()
        s.unranked = true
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
    fireHeld = false
    if (command === 'start') begin(practice(s.mode) ? settings.challenge : freeMode())
    else if (command === 'practice') begin(freeMode())
    else if (command === 'settings') open('settings')
    else {
      const change = { slower: -10, less: -1, more: 1, faster: 10 }[command]
      if (change === undefined) return false
      settings.sensitivity = math.clamp(Math.round(100 * settings.sensitivity) + change, 1, 300) / 100
      settingsChanged('sensitivity')
      sound.unlock()
      sound.play('click')
    }
    return true
  }
  function equip(id) {
    if (marker.missing(id)) {
      if (panel === 'loadout') marker.collect(id)
      else {
        hud.toast('装备已放下 · 靠近按 F 拾取，或按 B 取回')
        return
      }
    }
    const wasStorm = skillsNow.armed
    if (!switchSlot(s, id) && !wasStorm) return
    if (wasStorm) {
      skillsNow.armed = false
      s.cooldown = Math.max(s.cooldown, 0.24)
    }
    swingTime = volleyTime = motion.swing = motion.volley = motion.storm = 0
    motion.slot = id
    aim = fireHeld = false
    motion.inspect = motion.reload = motion.recoil = motion.burst = 0
    swapTime = 0.32
    motion.swap = phase === 'lobby' ? 0 : 0.78
    if (phase === 'lobby') swapTime = 0
    $('aim').classList.remove('active')
    hud.showSlot(id)
    sound.play('swap', { slot: id })
    dirty = true
    hud.update(s, skillsNow)
  }
  function cast(i) {
    if (phase !== 'playing') return
    const r = Number(pressed.has('KeyD')) - Number(pressed.has('KeyA')) + stickX
    const f = Number(pressed.has('KeyW')) - Number(pressed.has('KeyS')) + stickY
    const kind = trigger(
      skillsNow,
      i,
      r * Math.cos(yaw) - f * Math.sin(yaw),
      -f * Math.cos(yaw) - r * Math.sin(yaw),
      yaw,
    )
    if (!kind) {
      if (i === 2 && skillsNow.wind > dashWindow) return
      if (i === 3 && skillsNow.armed) return
      if (!settings.autoSkills)
        hud.toast(
          [
            '瞬云已用完',
            '凌空已用完',
            '逐风还需击破 ' + (2 - skillsNow.kills) + ' 靶',
            '飓刃充能 ' + skillsNow.charges[3] + ' / 8',
          ][i],
        )
      return
    }
    sound.play(kind === 'dash' ? 'wind' : skills[i].sound)
    if (kind === 'prime') return
    motion.inspect = 0
    fireHeld = aim = false
    $('aim').classList.remove('active')
    castTime = kind === 'storm' ? 0 : 0.55
    if (kind === 'lift') {
      grounded = false
      dy = 0
    }
    if (kind === 'cloud') clouds.launch()
    if (kind === 'dash') {
      vx = vz = 0
    }
    if (kind === 'storm') {
      s.reload = motion.reload = motion.burst = motion.recoil = 0
      swapTime = motion.swap = swingTime = motion.swing = 0
    }
  }
  function interact() {
    const dropped = marker.near(camera.position)
    if (terminal(view.target({ x: 0, y: 0 }))) return
    if (dropped) {
      marker.collect(dropped)
      equip(dropped)
      hud.toast('已拾取 ' + devices[dropped - 1].name)
    } else if (!hud.imported.map && board.near(camera)) {
      board.reset()
      hud.toast('环靶已清空')
    } else return
    sound.play('interact')
  }
  function deskAt(e) {
    const rect = canvas.getBoundingClientRect()
    return view.target({
      x: (2 * (e.clientX - rect.left)) / rect.width - 1,
      y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
    })
  }
  canvas.addEventListener('pointermove', (e) => {
    if (phase === 'lobby') {
      hover = deskAt(e)
      canvas.style.cursor = hover ? 'pointer' : 'crosshair'
    }
  })
  const actions = {
    start: () => start(),
    resume: () => start(),
    retry: () => begin(report?.mode ?? s.mode),
    practice: () => begin(freeMode()),
    challenge: () => begin(settings.challenge),
    home: () => home(),
    back,
    full: fullscreen,
    pause: () => pause(),
    finish: home,
    agent: () => open('agent'),
    map: () => open('map'),
    loadout: () => open('loadout'),
    settings: () => open('settings'),
    equipment: () => open('equipment'),
    mode: () => open('mode'),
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
    const { action, setting, value } = el.dataset
    if (
      !['fire', 'aim', 'reload', 'jump', 'start', 'retry', 'resume', 'sound', 'pause', 'finish'].includes(
        action,
      )
    )
      sound.play('click')
    if (el.dataset.clear) {
      modelChange(el.dataset.clear, null, '')
      $('assetMessage').textContent = '已还原内置模型'
    } else if (el.dataset.slot) {
      equip(Number(el.dataset.slot))
      back()
    } else if (el.dataset.ability) {
      if (phase === 'lobby') start()
      cast(Number(el.dataset.ability))
    } else if (setting) {
      settings[setting] = setting === 'challenge' ? value : setting === 'unlimited' ? Boolean(+value) : +value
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
  $('app').addEventListener('change', (e) => {
    const key = e.target.dataset.number
    if (!key) return
    const input = e.target
    if (Number.isFinite(input.valueAsNumber))
      settings[key] = Math.round(100 * math.clamp(input.valueAsNumber, +input.min, +input.max)) / 100
    settingsChanged(key)
  })
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      if (phase !== 'playing') {
        document.exitPointerLock()
        return
      }
      locked = true
      $('inputState').textContent = ''
      edgeX = edgeY = 0
      drag = null
    } else if (locked) {
      locked = false
      pause()
    }
  })
  document.addEventListener('pointerlockerror', () => setTimeout(fallback, 250))
  window.addEventListener('blur', () => pause())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  const menus = { F2: 'agent', F3: 'mode', KeyB: 'loadout', KeyM: 'map', KeyO: 'settings', KeyP: 'pause' }
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.isComposing) return
    const k = e.code
    if (k === 'Escape') {
      e.preventDefault()
      if (e.repeat) return
      if (phase === 'playing') pause()
      else if (panel) back()
      return
    }
    if (panel) {
      if (menus[k] === panel && !e.repeat && !e.target.matches('input')) {
        e.preventDefault()
        back()
      } else if (k === 'Tab') {
        const focus = [...$('dialog').querySelectorAll('button:not([hidden]),input')]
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
    if (k === 'Tab' && phase === 'lobby') return
    if (
      menus[k] ||
      k === 'Space' ||
      k === 'Tab' ||
      k.startsWith('Arrow') ||
      (e.ctrlKey && phase === 'playing')
    )
      e.preventDefault()
    if (e.repeat) return
    if (menus[k]) {
      if (k !== 'KeyP' || phase === 'playing') open(menus[k])
      return
    }
    if (
      phase === 'lobby' &&
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Enter', 'Space'].includes(k) &&
      !e.target.closest('button')
    ) {
      e.preventDefault()
      start()
      if (k === 'Enter' || k === 'Space') return
    }
    if (phase !== 'playing') return
    if (k === 'Space') jump()
    if (k === 'KeyT') {
      returnDesk()
      return
    }
    if (k === 'KeyY' && !s.reload && !skillsNow.armed) {
      aim = false
      motion.inspect = 0.001
      sound.play('inspect', { slot: s.slot })
    }
    if (k === 'KeyR') reload()
    if (k === 'KeyF') interact()
    if (k === 'KeyG' && !skillsNow.armed && grounded && marker.put(s.slot, camera.position, height, yaw)) {
      equip([1, 2, 3].find((id) => !marker.missing(id)))
      sound.play('interact')
    }
    if (k === 'KeyL') {
      fallbackNotice = false
      lock()
    }
    if (k === 'Tab') $('app').classList.add('stats-open')
    if (/^Digit[123]$/.test(k)) equip(+k.slice(-1))
    const i = skills.findIndex((skill) => k === 'Key' + skill.key)
    if (i >= 0) cast(i)
    pressed.add(k)
  })
  window.addEventListener('keyup', (e) => {
    pressed.delete(e.code)
    if (e.code === 'KeyC') clouds.release()
    if (e.code === 'Tab') $('app').classList.remove('stats-open')
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (phase !== 'playing' || !e.deltaY) return
      e.preventDefault()
      if (swapTime) return
      for (let step = 1; step <= 2; step++) {
        const id = 1 + ((s.slot + 2 + Math.sign(e.deltaY) * step) % 3)
        if (!marker.missing(id)) {
          equip(id)
          return
        }
      }
    },
    { passive: false },
  )
  function turn(dx, dy) {
    yaw -= dx
    pitch = math.clamp(pitch - dy, -1.53, 1.53)
    motion.swayX = math.clamp(motion.swayX + dx * 6, -1, 1)
    motion.swayY = math.clamp(motion.swayY + dy * 6, -1, 1)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
  }
  function look(dx, dy, isTouch = false) {
    const scale = turnScale(settings, motion.ads, isTouch)
    turn(dx * scale, dy * scale)
  }
  function jump() {
    if (grounded && crouch < 0.5) {
      grounded = false
      dy = 5.55
      sound.play('jump')
    }
  }
  function reload() {
    if (!skillsNow.armed && beginReload(s, settings.unlimited)) {
      sound.play('reload', { slot: s.slot })
      if (s.resupplying) hud.toast('备用能量不足 · 自动补给')
    }
  }
  function fire(alt = false) {
    if (phase !== 'playing' || s.cooldown > 0 || s.reload > 0 || skillsNow.lock > 0) return
    if (!alt && terminal(view.target({ x: 0, y: 0 }))) return
    const storm = skillsNow.armed,
      melee = !storm && s.slot === 3,
      burst = !storm && alt && s.slot === 2
    if (!storm && !melee && !s.ammo && !settings.unlimited) return
    const type = storm ? 'storm' : melee ? (alt ? 'heavy' : 'slash') : burst ? 'burst' : 'pulse'
    const count = storm && alt ? skillsNow.blades : burst ? Math.min(3, settings.unlimited ? 3 : s.ammo) : 1
    const first = storm || melee || burst
    if (first) {
      s.cooldown = storm ? (alt ? 0.5 : 0.19) : melee ? (alt ? 0.82 : 0.46) : 0.44
      if (burst && !settings.unlimited) s.ammo -= count
    }
    if (melee) {
      swingTime = alt ? 0.6 : 0.39
      swingSide = alt ? 1 : -swingSide
      motion.heavy = alt
    } else if (storm) {
      volleyTime = 0.22
      motion.volleySide = skillsNow.blades % 2 ? 1 : -1
      motion.volleyAll = alt
    } else {
      motion.recoil = 1
      motion.burst = Math.min(1, motion.burst + 0.36)
      view.prop.fire()
    }
    if ((!storm && s.slot === 2) || alt) fireHeld = false
    motion.inspect = 0
    sound.play(storm ? 'blade' : melee ? 'slash' : 'pulse', { slot: s.slot, outdoor: surface.outdoor })
    let down = false
    const offset = Math.random() * Math.PI * 2
    camera.updateMatrixWorld()
    for (let n = 0; n < count; n++) {
      const amount =
        melee || (storm && !alt)
          ? 0
          : storm || burst
            ? n === 0
              ? 0
              : (storm ? 0.087 : 0.055) * (0.6 + Math.random() * 0.4)
            : Math.sqrt(Math.random()) * errorRadius(motion, settings.error)
      const phi = offset + n * 2.4
      const dx = (amount * Math.cos(phi)) / camera.aspect,
        dy = amount * Math.sin(phi)
      const ring = !melee && surface.outdoor && !hud.imported.map && board.hit(camera, dx, dy)
      const hit = !ring && field.cast(dx, dy, melee ? 2.2 : 49)
      const bot = hit?.object?.userData.bot,
        zone = hit?.object?.userData.zone
      const result = first ? registerHit(s, bot, zone, type) : shoot(s, bot, zone, settings.unlimited)
      if (!result) break
      if (ring) {
        s.hits++
        sound.play('hit')
        hud.ring(ring)
      } else if (!result.hit) field.miss()
      else {
        field.impact(hit, result.down)
        sound.play(result.head ? 'head' : 'hit')
        if (result.down) {
          sound.play('down')
          onBreak(skillsNow)
          down = true
        }
        hud.feedback(result, s.combo)
      }
    }
    if (storm) {
      expend(skillsNow, alt, down)
      if (!skillsNow.armed) {
        swapTime = 0.32
        fireHeld = false
      }
    }
    hud.update(s, skillsNow)
  }
  document.addEventListener('mousemove', (e) => {
    if (phase !== 'playing' || touch) return
    if (locked) return look(e.movementX, e.movementY)
    if (e.target !== canvas) {
      edgeX = edgeY = 0
      mouseInside = false
      return
    }
    if (mouseInside) look(e.movementX, e.movementY)
    mouseInside = true
    const edge = (x, n) => Math.max(0, 1 - (n - x) / 28) - Math.max(0, 1 - x / 28)
    edgeX = edge(e.clientX, innerWidth)
    edgeY = edge(e.clientY, innerHeight)
  })
  canvas.addEventListener('mouseleave', () => {
    edgeX = edgeY = 0
    mouseInside = false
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
    if (e.button === 2 && (skillsNow.armed || s.slot !== 1)) return fire(true)
    if (e.button === 2) {
      aim = settings.toggleADS ? !aim : true
      return
    }
    if (e.button !== 0) return
    fireHeld = true
    fire()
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
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2 && !settings.toggleADS) aim = false
    if (e.button === 0) fireHeld = false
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
      if (action === 'aim' && (skillsNow.armed || s.slot !== 1)) return fire(true)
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
    const key = (k) => Number(pressed.has(k))
    const right = key('KeyD') - key('KeyA') + stickX
    const forward = key('KeyW') - key('KeyS') + stickY
    const length = Math.hypot(right, forward)
    const ducking = key('ControlLeft') || key('ControlRight')
    const walk = key('ShiftLeft') || key('ShiftRight')
    const boost = skillsNow.dash > 0
    const keySpeed = walk ? 0.24 : 1.52
    turn(
      (key('ArrowRight') - key('ArrowLeft') + edgeX * 1.15) * keySpeed * dt,
      (key('ArrowDown') - key('ArrowUp') + edgeY * 0.8) * keySpeed * dt,
    )
    motion.crouch = crouch = math.damp(crouch, ducking, 17, dt)
    motion.ads = math.damp(motion.ads, aim && !s.reload && s.slot === 1 && !skillsNow.armed ? 1 : 0, 22, dt)
    motion.focus = 0
    motion.wind = math.damp(motion.wind, boost ? 1 : 0, 18, dt)
    motion.sprint = math.damp(motion.sprint, boost && length && !aim ? 1 : 0, 11, dt)
    const scale = speed(skillsNow.armed ? 3 : s.slot, walk, ducking, aim, false) / Math.max(1, length)
    vx = velocity(vx, (right * Math.cos(yaw) - forward * Math.sin(yaw)) * scale, grounded, dt)
    vz = velocity(vz, -(forward * Math.cos(yaw) + right * Math.sin(yaw)) * scale, grounded, dt)
    const p = camera.position
    const oldX = p.x,
      oldZ = p.z
    const roam = practice(s.mode) && !hud.imported.map
    const obstacles = roam ? field.obstacles() : []
    const distance = dashStep(skillsNow, dt)
    const steps = Math.max(1, Math.ceil(distance / 0.16))
    const mx = boost ? (skillsNow.dx * distance) / steps : vx * dt
    const mz = boost ? (skillsNow.dz * distance) / steps : vz * dt
    let next
    for (let i = 0; i < steps; i++) {
      next = floorStep(p.x + mx, p.z + mz, p.x, p.z, height, roam, obstacles)
      p.x = next.x
      p.z = next.z
    }
    if (boost) vx = vz = 0
    const dist = Math.hypot(p.x - oldX, p.z - oldZ)
    motion.moving = math.damp(motion.moving, Math.min(1, dist / Math.max(0.001, dt * 5.4)), 27, dt)
    surface = surfaceAt(p.x, p.z)
    sound.ambience(true, surface.outdoor)
    if (!grounded || height > next.floor + 0.28) {
      grounded = false
      if (skillsNow.lift > 0) {
        const t = skillsNow.lift
        const left = Math.max(0, t - dt)
        height += (5 * (t * t - left * left)) / 0.36
        dy = 0
        if (!surface.outdoor && !hud.imported.map && height > 6.4) {
          height = 6.4
          skillsNow.lift = 0
        }
      } else {
        dy -= 16 * dt
        if (pressed.has('Space') && dy < -2.35) dy = -2.35
        height += dy * dt
      }
      if (height <= next.floor && dy <= 0) {
        height = next.floor
        dy = 0
        grounded = true
        sound.play('land', surface)
      }
    } else {
      height = next.floor
      step += dist
      if (step > 1.9) {
        stepSide *= -1
        sound.play('step', { ...surface, pan: stepSide * 0.18, quiet: !!(walk || ducking) })
        step = 0
      }
    }
    if (surface.checkpoint && grounded && surface.checkpoint === checkpoint + 1) {
      checkpoint++
      sound.play('checkpoint')
      hud.toast(checkpoint === 3 ? '庭院路线完成 · 3 / 3' : '庭院检查点　' + checkpoint + ' / 3')
    } else if (!surface.outdoor) checkpoint = 0
    skillsNow.drift = !grounded && pressed.has('Space') && dy < 0
    motion.airborne = math.damp(motion.airborne, grounded ? 0 : 1, 13, dt)
    p.y = 1.66 + height - crouch * 0.61
  }
  let fpsFrames = 0,
    fpsSince = performance.now()
  function frame(now) {
    requestAnimationFrame(frame)
    const delta = Math.max(0, (now - last) / 1000)
    if (phase === 'lobby' && delta < 1 / 45 && !dirty) return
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
      if (event === 'end') finish()
      if (event === 'spawn') field.spawn()
      if (event === 'expired') {
        field.expire()
        sound.play('last')
      }
      if (prevReload && !s.reload) sound.play('ready', { slot: s.slot })
      if (limits[s.mode] && Math.floor(s.elapsed) !== prevTime && s.elapsed >= limits[s.mode] - 5)
        sound.play('last')
      if (!s.ammo && !s.reload && !s.cooldown && s.slot !== 3) reload()

      swapTime = Math.max(0, swapTime - dt)
      castTime = Math.max(0, castTime - dt)
      swingTime = Math.max(0, swingTime - dt)
      volleyTime = Math.max(0, volleyTime - dt)
      motion.cut = swingTime ? 1 - swingTime / (motion.heavy ? 0.6 : 0.39) : 0
      motion.swing = swingSide * Math.sin((Math.PI * swingTime) / (motion.heavy ? 0.6 : 0.39))
      motion.volley = Math.sin((Math.PI * volleyTime) / 0.22)
      motion.swap = Math.sin((swapTime / 0.32) * 2.22)
      motion.ability = Math.sin((castTime / 0.55) * Math.PI)
      move(dt)
      recover(skillsNow, dt, settings.autoSkills)
      clouds.update(dt, pressed.has('KeyC'))

      if (motion.inspect) motion.inspect += dt / 1.7
      if (motion.inspect >= 1 || aim || s.reload) motion.inspect = 0
      motion.reload = s.reload ? 1 - s.reload / refill : 0
      motion.charge = s.capacity ? s.ammo / s.capacity : 1
      hud.update(s, skillsNow)
    }
    const sim = phase === 'playing' || phase === 'lobby' ? dt : 0
    clock += sim
    motion.recoil = math.damp(motion.recoil, 0, 19, sim)
    field.update(sim, clock, s.elapsed)
    if (phase === 'playing' && fireHeld) {
      fire()
      motion.charge = s.capacity ? s.ammo / s.capacity : 1
    }
    motion.storm = math.damp(motion.storm, skillsNow.armed ? 1 : 0, 13, sim)
    motion.blades = skillsNow.blades
    marker.update(clock)
    motion.swayX = math.damp(motion.swayX, 0, 10, sim)
    motion.swayY = math.damp(motion.swayY, 0, 10, sim)
    motion.burst = Math.max(0, motion.burst - sim * 1.6)
    if (phase === 'playing') {
      hover = view.target({ x: 0, y: 0 })
      const dropped = marker.near(camera.position)
      hud.live(
        skillsNow,
        hover
          ? '左键 / F　操作控制台'
          : dropped
            ? 'F　拾取 ' + devices[dropped - 1].name
            : !hud.imported.map && board.near(camera)
              ? 'F　清空环靶记录'
              : '',
        skillsNow.armed || s.slot === 3 ? 0 : errorRadius(motion, settings.error),
        motion,
        report || s,
      )
    }
    motion.desk = math.damp(motion.desk ?? 0, hover && !panel && !aim ? 1 : 0, 14, sim)
    const scoped = math.smoothstep(motion.ads, 0.56, 0.95)
    $('brackets').style.opacity = scoped
    $('crosshair').style.opacity = 1 - scoped
    view.refresh(report || s, settings, phase)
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
    '<div><strong>RANGE</strong> <i>05</i><p>无法加载三维场景，请在启用 WebGL 2 的浏览器中打开。</p><button class="action primary" style="width:100%">重新加载</button></div>'
  $('loading').querySelector('button').onclick = () => location.reload()
})
