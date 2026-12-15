import { startView } from './arena/layout.js'
import { showCatalog } from './ui/catalog.js'
import { previewFinishes } from './ui/catalogArt.js'
import {
  createTrack,
  cancelTrack,
  startTrack,
  advanceTrack,
  projectTrack,
  resetCasting,
  tideTimings,
} from './gameplay/actionTrack.js'
import { beginSkill, advanceSkills, startVolley, deferSkill, takeSkills } from './gameplay/skillSequence.js'
import './style.css'
import './ui/shop.css'
import './ui/reticle.css'
import { mountShop } from './ui/shop.js'
import { vitalEffects } from './ui/vitalEffects.js'
import { advanceVitals, resolveFall, vitals } from './gameplay/vitals.js'
import { byId } from './gameplay/arsenal.js'
import { aimTime, advanceSight, afterShotSight, sightDelay } from './gameplay/sights.js'
import { cycleCues, individualReloadCues } from './viewmodel/cycleCues.js'
import { reloadCues, inspectCues } from './viewmodel/gestureCues.js'
import { projectEquip, inspectDuration } from './viewmodel/equipMotion.js'
import { createMouseLock } from './input/mouseLock.js'
import { isWindows, setDragListener } from './input/windows.js'
import { guardCanvas, protectGameplayKeys } from './input/gameKeys.js'
import { createClouds } from './viewmodel/wind.js'
import { surfaceAt } from './arena/walk.js'
import { locomotion, requestJump, movePlayer } from './gameplay/locomotion.js'
import { primeReaction } from './gameplay/reaction.js'
import {
  handling,
  movementThreshold,
  sampleRadius,
  horizontalKick,
  settleAfterLanding,
  offsets,
  impulse,
  releaseKick,
  dispersion,
  projectError,
  playInterval,
  calibratedSensitivity,
} from './gameplay/handling.js'
import { createBoard } from './targets/board.js'
import { meleeReach, splitDistance } from './gameplay/damage.js'
import { drawMap } from './ui/map.js'
import { createMarker } from './viewmodel/marker.js'
import { turnScale, speed, stepLength, skills, expend, skillState, advanceTailwind } from './gameplay/controller.js'
import { MathUtils as math } from 'three'
import { createScene } from './scene.js'
import { createHUD } from './ui/hud.js'
import { createField } from './targets/field.js'
import { createSound } from './sound.js'
import { audioTakes } from './assets/first-person/audio.js'
import { loadLocalModel } from './imports.js'
import { setBotColor } from './targets/bots.js'
import {
  advance,
  beginReload,
  cancelBurst,
  switchSlot,
  equipped,
  refillAll,
  feedsIndividually,
  practice,
  defaults,
  restoreSettings,
  goals,
  limits,
  session,
  spendRound,
  registerHit,
} from './gameplay/training.js'

const $ = (id) => document.getElementById(id)
const read = (key, fallback) => {
  try {
    const current =
      localStorage.getItem('indoor.v16.' + key) ??
      localStorage.getItem('indoor.v15.' + key) ??
      localStorage.getItem('indoor.v14.' + key) ??
      localStorage.getItem('indoor.v13.' + key) ??
      localStorage.getItem('indoor.v12.' + key) ??
      localStorage.getItem('indoor.v11.' + key) ??
      localStorage.getItem('indoor.v10.' + key) ??
      localStorage.getItem('indoor.v9.' + key) ??
      localStorage.getItem('indoor.v8.' + key) ??
      localStorage.getItem('indoor.v7.' + key)
    const previous =
      key === 'settings' && current === null
        ? (localStorage.getItem('indoor.v6.settings') ??
          localStorage.getItem('indoor.v5.settings') ??
          localStorage.getItem('indoor.v4.settings'))
        : null
    return JSON.parse(current ?? previous) ?? fallback
  } catch {
    return fallback
  }
}
const save = (key, value) => {
  try {
    localStorage.setItem('indoor.v16.' + key, JSON.stringify(value))
  } catch {
    /* Private browsing may disable storage. */
  }
}
const windows = isWindows()
const windowsLauncher = windows && location.hash === '#raw'
// Only seed an empty launcher profile. Saved input preferences win.
const settings = restoreSettings(read('settings', windowsLauncher ? { rawMouse: 1 } : {}))
const canvas = $('world')

async function boot() {
  await Promise.all([
    document.fonts.load('700 20px "Barlow Condensed"'),
    document.fonts.load('700 20px Rajdhani'),
    document.fonts.load('400 20px "Rajdhani Light"'),
  ])
  const view = createScene(canvas, windowsLauncher)
  const { camera, scene } = view
  const sound = createSound(audioTakes)
  const player = vitals()
  const hud = createHUD(settings, player)
  const field = createField(scene, camera, view.worldMesh)
  const clouds = createClouds(scene, camera, field.trace, () => sound.play('cloudBloom'))
  const board = createBoard(view.worldMesh, field.trace, field.scaleTo)
  const marker = createMarker(scene, view.prop)
  const pressed = new Set()
  const freeMode = () => (settings.strafe ? 'move' : 'free')
  const skillsNow = skillState()
  const tide = createTrack()
  const mirror = () => (settings.left ? -1 : 1)
  let measuring = false,
    measuredAngle = 0
  const body = locomotion()
  const control = handling()
  let quietStep = false,
    report = null
  let swapTime = 0,
    queuedTap = '',
    heavyHeld = false
  let windowed = false,
    mouseInside = false,
    pointerX = 0,
    pointerY = 0,
    resumeSkill = null,
    lastUnlock = -Infinity,
    lockReason = '',
    lastWheel = -Infinity
  let surface = surfaceAt(0, startView.z)
  const motion = {
    moving: 0,
    sprint: 0,
    ads: 0,
    optical: 0,
    airborne: 0,
    recoil: 0,
    shotAge: Infinity,
    shotGap: Infinity,
    shotCount: 0,
    shotLean: 0,
    shotAlternate: false,
    reload: 0,
    replay: null,
    charge: 1,
    slot: 1,
    storm: 0,
    blades: 0,
    swing: 0,
    heavy: false,
    wind: 0,
    focus: 0,
    equipAge: Infinity,
    swap: 0,
    ability: 0,
    swayX: 0,
    swayY: 0,
    crouch: 0,
    stride: 0,
    strafe: 0,
    velocity: 0,
    stability: '稳定',
    land: 0,
  }
  let phase = 'lobby',
    panel = '',
    shopPreviewSlot = 0,
    s = session(freeMode(), settings.level, read('loadout', []))
  const loadoutIds = () => [s.loadout[0].id, s.loadout[1].id]
  // Prepare only a settled hover/focus. Sweeping across the store should
  // never synchronously build an entire catalogue of meshes.
  let warmTimer
  function warmCard(event) {
    const card = event.target.closest('[data-weapon]')
    if (!card || card.contains(event.relatedTarget)) return
    clearTimeout(warmTimer)
    warmTimer = setTimeout(() => {
      if (card.isConnected && card.matches(':hover, :focus')) {
        view.prepare(byId[card.dataset.weapon], settings.legacySkin)
        sound.prepare(card.dataset.weapon)
      }
    }, 80)
  }
  $('dialog').addEventListener('pointerover', warmCard)
  $('dialog').addEventListener('focusin', warmCard)
  function syncEquipment() {
    const w = equipped(s)
    motion.slot = s.slot
    motion.weaponId = s.slot === 3 ? undefined : w.id
    motion.legacySkin = !!settings.legacySkin
    motion.equipDuration = w.equip
    motion.reloadDuration = w.refill
    motion.zoom = w.zoom ?? 1
    motion.sniper = w.category === 'sniper'
  }
  let yaw = 0,
    pitch = startView.pitch,
    lastPlay = performance.now(),
    step = 0,
    clock = 0,
    last = performance.now()
  let fireHeld = false,
    aim = false,
    lastVolume = settings.volume || 55
  let touch = matchMedia('(pointer:coarse)').matches,
    drag = null,
    stickX = 0,
    stickY = 0
  let record = null,
    newRecord = false,
    dirty = true
  const mouse = createMouseLock(canvas, {
    ready: enterPlay,
    lost: () => {
      lastUnlock = performance.now()
      pause()
    },
    denied: (reason) => {
      lockReason = reason
      const pendingSkill = resumeSkill
      suspend('mouse')
      resumeSkill = pendingSkill
    },
  })
  const running = () => phase === 'playing' && (touch || windowed || mouse.held)
  const activeInput = () => running() && player.hp > 0
  guardCanvas(canvas, () => phase === 'playing' || mouse.pending)
  window.addEventListener('resize', () => {
    dirty = true
  })
  function paint() {
    dirty = true
    hud.screen(phase, panel, s, record, newRecord, report, lockReason)
    hud.sync()
    hud.update(s, skillsNow, motion)
    if (panel === 'loadout') {
      const catalog = $('catalog')
      mountShop(catalog, s.slot, marker.missing, player)
      previewFinishes(catalog)
    }
    if (panel === 'gallery') {
      const previews = document.querySelectorAll('[data-preview]')
      const catalog = $('gallery')
      view.preview(previews).then((angle) => {
        if (catalog.isConnected) showCatalog(catalog, shopPreviewSlot || s.slot, previews, angle)
      })
      for (const b of $('dialog').querySelectorAll('[data-slot]')) {
        if (marker.missing(+b.dataset.slot)) b.lastElementChild.textContent = '取回'
      }
    }
    if (panel === 'map') drawMap($('mapView'), camera, field.obstacles(), !!hud.imported.map)
  }
  function stopInput() {
    sound.stopAction()
    queuedTap = tide.queue = ''
    cancelBurst(s)
    pressed.clear()
    motion.queuedSkill = null
    heavyHeld = false
    measuring = false
    body.jumpBuffer = 0
    body.blockedDash = null
    clouds.release()
    skillsNow.guiding = motion.cloudSteering = false
    fireHeld = aim = false
    drag = null
    stickX = stickY = 0
    lastWheel = -Infinity
    resumeSkill = null
    control.adsProgress = motion.ads = motion.optical = 0
    motion.zoom = equipped(s).zoom ?? 1
    mouseInside = false
    $('aim').classList.remove('active')
    $('stick').firstElementChild.style.transform = ''
    $('app').classList.remove('stats-open')
    sound.ambience(false)
  }
  function clearControls() {
    stopInput()
    canvas.style.cursor = ''
    $('inputState').textContent = ''
    $('app').removeAttribute('data-locking')
    mouse.release()
  }
  function die() {
    // Retain the current pointer lock. No fresh activation is needed on return.
    stopInput()
    cancelTrack(tide)
    resetCasting(motion)
    Object.assign(skillsNow, skillState())
    clouds.clear()
    swapTime = s.cooldown = s.reload = 0
    motion.replay = null
    motion.equipAge = Infinity
    motion.inspect = motion.reload = motion.swap = motion.sprint = motion.wind = 0
    motion.storm = motion.focus = motion.swing = 0
    resetAim()
    sound.play('death')
  }
  function tickLife(dt) {
    if (!advanceVitals(player, dt)) return
    returnDesk()
    sound.ambience(true, surface.outdoor)
    sound.play('respawn')
  }
  function returnDesk() {
    Object.assign(body, locomotion())
    Object.assign(control, handling())
    skillsNow.dash = skillsNow.lift = skillsNow.cloud = 0
    skillsNow.tailwind = motion.tailwind = 0
    sound.tailwind(0)
    sound.stopAction()
    queuedTap = ''
    cancelBurst(s)
    if (tide.clip !== 'draw') cancelTrack(tide)
    if (!motion.volleyCount && (!skillsNow.armed || motion.summon >= 1)) {
      resetCasting(motion)
      skillsNow.lock = 0
    }
    motion.queuedSkill = null
    heavyHeld = false
    clouds.release()
    skillsNow.guiding = skillsNow.drift = false
    motion.sprint = motion.wind = 0
    step = yaw = 0
    pitch = hud.imported.map ? 0 : startView.pitch
    aim = false
    $('aim').classList.remove('active')
    surface = surfaceAt(0, startView.z)
    camera.position.set(0, 1.66, hud.imported.map ? 12 : startView.z)
    camera.rotation.set(pitch, 0, 0, 'YXZ')
    Object.assign(motion, {
      moving: 0,
      stride: 0,
      velocity: 0,
      crouch: 0,
      strafe: 0,
      land: 0,
      ads: 0,
      optical: 0,
      recoil: 0,
      shotAge: Infinity,
      shotGap: Infinity,
      shotCount: 0,
      shotLean: 0,
      shotAlternate: false,
      airborne: 0,
      swayX: 0,
      swayY: 0,
    })
  }
  function reset(mode, { reposition = false, fromDesk = false } = {}) {
    if (!player.hp) {
      Object.assign(player, vitals())
      reposition = true
    }
    if (reposition) returnDesk()
    report = record = null
    newRecord = false
    marker.reset()
    const prior = s
    s = session(mode, settings.level, loadoutIds())
    switchSlot(s, prior.slot)
    syncEquipment()
    s.cooldown = 0
    if (fromDesk) {
      // A button press is a real impact, including the last round in a magazine.
      for (const key of ['ammo', 'charges', 'reserve', 'cooldown']) s[key] = prior[key]
    }
    s.initialArmor = s.armor = settings.armor
    s.usedUnlimited = settings.unlimited
    s.strafe = !!settings.strafe
    s.error = settings.error
    Object.assign(skillsNow, skillState())
    motion.tailwind = 0
    sound.tailwind(0)
    fireHeld = aim = false
    $('aim').classList.remove('active')
    clouds.clear()
    sound.stopAction()
    motion.replay = null
    motion.equipAge = Infinity
    queuedTap = ''
    swapTime = 0
    motion.queuedSkill = null
    heavyHeld = false
    cancelTrack(tide)
    resetCasting(motion)
    Object.assign(motion, { slot: s.slot, storm: 0, blades: 0, swing: 0, wind: 0, volley: 0 })
    if (!fromDesk) resetAim()
    hud.clearSamples()
    Object.assign(motion, { inspect: 0, recoil: fromDesk ? 1 : 0, reload: 0, charge: 1, swap: 0, ability: 0, focus: 0 })
    field.reset(mode, { count: settings.count, strafe: !!settings.strafe })
    if (mode === 'reflex') {
      primeReaction(s)
      field.expire()
    }
    lastPlay = last = performance.now()
    paint()
  }
  function home() {
    clearControls()
    Object.assign(player, vitals())
    phase = 'lobby'
    switchSlot(s, 1)
    motion.slot = 1
    windowed = false
    panel = ''
    board.restart()
    reset(freeMode(), { reposition: true })
  }
  function settingsChanged(key) {
    if (settings.unlimited) refillAll(s)
    motion.legacySkin = !!settings.legacySkin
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
    if (!settings.error) releaseKick(control)
    motion.left = settings.left
    if (key === 'rawMouse') windowed = false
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
    hud.update(s, skillsNow, motion)
  }
  // Do not hide a free desktop pointer, advance the timer or consume a shot
  // until the browser actually grants the same input mode on every entry.
  function start(skill = panel === 'mouse' ? resumeSkill : null) {
    if (phase === 'playing' || mouse.pending) return
    sound.unlock()
    resumeSkill = skill
    if (touch || windowed) return enterPlay(touch ? 'touch' : 'window')
    $('app').setAttribute('data-locking', '')
    $('inputState').textContent = '正在锁定鼠标…'
    mouse.request(!!settings.rawMouse)
  }
  function enterPlay(mode) {
    if (windows) setDragListener(canvas, dragLook, mode)
    const fresh = phase === 'lobby'
    phase = 'playing'
    panel = ''
    mouseInside = false
    drag = null
    $('app').removeAttribute('data-locking')
    $('inputState').textContent = {
      touch: '',
      window: '窗口模式 · Alt 移回鼠标',
      standard: '标准输入 · 已锁定',
      raw: '原始输入 · 已锁定',
    }[mode]
    canvas.style.cursor = windowed ? 'crosshair' : 'none'
    paint()
    canvas.focus({ preventScroll: true })
    sound.ambience(player.hp > 0, surface.outdoor, skillsNow.drift)
    for (const item of s.loadout) sound.prepare(item.id)
    sound.tailwind(skillsNow.tailwind)
    if (fresh && s.mode === 'reflex') sound.play('start')
    lastPlay = last = performance.now()
    if (resumeSkill !== null) cast(resumeSkill)
    resumeSkill = null
  }
  function begin(mode, options) {
    panel = ''
    reset(mode, options)
    if (phase !== 'playing') start()
    else if (mode === 'reflex') sound.play('start')
  }
  function pause(which = 'pause') {
    if (phase !== 'playing' && !mouse.pending) return
    suspend(which)
  }
  function suspend(which) {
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
        'instant', // Keep scores separate from the old charge-based trials.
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
    s = session('free', settings.level, loadoutIds())
    s.armor = s.initialArmor = settings.armor
    for (const k of ['slot', 'capacity', 'charges', 'reserve', 'ammo', 'reload', 'reloadDuration', 'cooldown']) s[k] = ended[k]
    field.expire()
    fireHeld = heavyHeld = false
    queuedTap = ''
    cancelTrack(tide)
    hud.toast('挑战完成 · ' + ended.kills + ' 击破' + (newRecord ? ' · 新纪录' : '') + '　Tab 查看成绩')
    paint()
  }
  function back() {
    if (panel === 'mouse') open('pause')
    else if (panel === 'gallery') open(shopPreviewSlot ? 'loadout' : 'equipment')
    else if (panel === 'equipment') open('loadout')
    else if (phase === 'paused') start()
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
    if (!command || command === 'display') return
    fireHeld = heavyHeld = false
    queuedTap = tide.queue = ''
    cancelBurst(s)
    if (command === 'start') begin(practice(s.mode) ? settings.challenge : freeMode(), { fromDesk: true })
    else if (command === 'practice') begin(freeMode(), { fromDesk: true })
    else {
      const change = { slower: -10, less: -1, more: 1, faster: 10 }[command]
      if (change === undefined) return
      settings.sensitivity =
        math.clamp(Math.round(1000 * settings.sensitivity) + change * 10, 10, 3000) / 1000
      settingsChanged('sensitivity')
      sound.unlock()
      sound.play('click')
    }
  }
  function equipCue(name, pan = 0) {
    // A captured track owns every beat, including the final ready cue.
    // Other slots and gestures still use their original cue crossings.
    const take = motion.replay
    if (sound.captured(take) && (name.startsWith(take.phase) ||
        (name === 'swap' && take.phase === 'equip') || (name === 'ready' && take.phase === 'reload'))) return
    sound.play(name, { slot: s.slot, pan: pan * mirror(), weaponId: motion.weaponId })
  }
  function beginEquip(id) {
    sound.stopAction()
    queuedTap = ''
    syncEquipment()
    view.prepare(equipped(s), settings.legacySkin)
    sound.prepare(motion.weaponId)
    swapTime = s.cooldown = phase === 'lobby' ? 0 : motion.equipDuration
    motion.equipAge = swapTime ? 0 : Infinity
    if (!swapTime) {
      motion.replay = null
      return
    }
    view.replay(motion, 'equip', clock)
    if (id === 3) {
      startTrack(tide, 'draw')
      sound.play('tideDraw', { pan: 0.12 * mirror() })
    } else equipCue('swap', 0.15)
  }
  function equip(id, keyPress = false, weaponId) {
    motion.queuedSkill = null
    if (skillsNow.guiding) {
      clouds.release()
      skillsNow.guiding = motion.cloudSteering = false
    }
    if (marker.missing(id)) {
      if (panel === 'loadout' || panel === 'gallery') marker.collect(id)
      else {
        hud.toast('装备已放下 · 靠近按 F 拾取，或按 B 取回')
        return
      }
    }
    const wasStorm = skillsNow.armed
    if (!switchSlot(s, id, weaponId) && !wasStorm) {
      // A fresh press of 3 can exit an ongoing spin. Never reset a strike
      // or shorten its recovery by reselecting the current slot.
      if (keyPress && id === 3 && tide.clip === 'inspect' && !s.cooldown && !skillsNow.lock) {
        motion.inspect = 0
        beginEquip(3)
      }
      return
    }
    cancelTrack(tide)
    heavyHeld = false
    if (wasStorm) {
      skillsNow.armed = false
      if (motion.castKind === 'storm') {
        motion.castKind = ''
        skillsNow.lock = 0
      }
    }
    motion.volleyProgress = 1
    motion.volleyCount = motion.swing = motion.volley = motion.storm = 0
    if (weaponId) {
      save('loadout', loadoutIds())
      hud.sync()
    }
    aim = fireHeld = false
    resetAim()
    motion.inspect = motion.reload = motion.recoil = 0
    beginEquip(id)
    $('aim').classList.remove('active')
    hud.showSlot(id)
    dirty = true
    hud.update(s, skillsNow, motion)
  }
  function cast(i, buffered) {
    if (!activeInput()) return
    syncCamera()
    const r = buffered?.right ?? Number(pressed.has('KeyD')) - Number(pressed.has('KeyA')) + stickX
    const f = buffered?.forward ?? Number(pressed.has('KeyW')) - Number(pressed.has('KeyS')) + stickY
    const direction = buffered?.yaw ?? yaw
    if (!buffered && deferSkill(skillsNow, motion, i, r, f, direction)) {
      if (i === 2) sound.tailwind(0)
      return
    }
    const resume = skillsNow.blades > 0
    const kind = beginSkill(skillsNow, motion, clouds, i, r, f, direction, buffered?.release)
    if (!kind) return
    if (i === 2) sound.tailwind(skillsNow.tailwind)
    if (kind === 'prime') return
    sound.stopAction()
    queuedTap = ''
    motion.equipAge = Infinity
    motion.replay = null
    sound.play(skills[i].sound, {
      resume,
      pan: kind === 'dash' ? motion.dashX * 0.52 : kind === 'cloud' ? -0.3 * mirror() : 0,
    })
    // A quick cast interrupts the previous equip/reload pose. The
    // activation and return clocks now control when input is available.
    swapTime = motion.swap = s.reload = motion.reload = s.burstLeft = 0
    s.cooldown = 0
    motion.inspect = 0
    fireHeld = aim = false
    $('aim').classList.remove('active')
    cancelTrack(tide)
    heavyHeld = false
    motion.swing = motion.cut = 0
    if (kind === 'lift') {
      body.grounded = false
      body.dy = 0
    }
    if (kind === 'dash') {
      motion.queuedSkill = null
      body.vx = body.vz = 0
    }
    if (kind === 'storm') {
      resetAim()
      motion.recoil = 0
    }
  }
  function interact() {
    syncCamera()
    const dropped = marker.near(camera.position)
    if (dropped) {
      marker.collect(dropped)
      equip(dropped)
      hud.toast('已拾取 ' + hud.loadoutName(dropped - 1))
    } else if (!hud.imported.map && board.near(camera)) {
      board.reset()
      hud.toast('环靶已清空')
    } else return
    sound.play('interact')
  }
  function calibration() {
    const target = $('targetAngle').valueAsNumber
    const value = calibratedSensitivity(settings.sensitivity, measuredAngle, target)
    $('applyAngle').disabled = value === null
    $('proposed').textContent =
      value === null ? (target > 0 ? '超出范围，请重新测量' : '输入目标转角') : value.toFixed(3)
    return value
  }
  function measure() {
    if (!measuring) {
      if (!practice(s.mode) || touch) return hud.toast('请在自由练习中使用鼠标校准')
      if (
        aim ||
        motion.ads ||
        fireHeld ||
        control.time < control.duration ||
        skillsNow.dash ||
        skillsNow.lift ||
        !body.grounded ||
        control.velocity > 0.1
      )
        return hud.toast('请在未开镜、静止瞄准时按 K 开始测量')
      for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) pressed.delete(key)
      measuring = true
      measuredAngle = 0
      return
    }
    measuring = false
    if (Math.abs(measuredAngle) < 1) return hud.toast('水平转角太小，按 K 重新测量')
    pause('calibration')
    $('measured').textContent = Math.abs(measuredAngle).toFixed(2) + '°'
    calibration()
    $('targetAngle').focus({ preventScroll: true })
  }
  const actions = {
    applyAngle: () => {
      const value = calibration()
      if (value === null) return
      settings.sensitivity = value
      settingsChanged('sensitivity')
      back()
      hud.toast('已应用灵敏度　' + value.toFixed(3))
    },
    start: () => start(),
    resume: () => panel === 'loadout' ? back() : start(),
    windowMode: () => {
      windowed = true
      start()
    },
    standardMouse: () => {
      settings.rawMouse = 0
      settingsChanged('rawMouse')
      start()
    },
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
    gallery: (button) => {
      shopPreviewSlot = Number(button.dataset.look) || 0
      open('gallery')
    },
    skin: () => {
      settings.legacySkin = !settings.legacySkin
      settingsChanged('legacySkin')
      paint()
    },
    mode: () => open('mode'),
    sound: () => {
      settings.volume = settings.volume ? 0 : lastVolume
      settingsChanged('volume')
      sound.play('click')
    },
    defaults: () => {
      windowed = false
      Object.assign(settings, defaults)
      settingsChanged()
    },
  }
  $('app').addEventListener('click', (e) => {
    if (mouse.pending) return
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
    } else if (el.dataset.weapon) {
      const weapon = byId[el.dataset.weapon]
      equip(weapon.slot, false, weapon.id)
      back()
    } else if (el.dataset.slot) {
      const slot = Number(el.dataset.slot)
      if (panel === 'gallery' && slot !== 3) {
        settings.legacySkin = true
        settingsChanged('legacySkin')
        equip(slot, false, slot === 1 ? 'vandal' : 'classic')
      } else equip(slot)
      if (panel === 'gallery') panel = 'loadout'
      back()
    } else if (el.dataset.ability) {
      if (phase === 'playing' && el.dataset.ability === '0' && e.detail > 0) return
      if (phase === 'lobby') start(Number(el.dataset.ability))
      else cast(Number(el.dataset.ability))
    } else if (setting) {
      settings[setting] = setting === 'challenge' ? value : setting === 'unlimited' ? Boolean(+value) : +value
      settingsChanged(setting)
    } else if (Object.hasOwn(actions, action)) actions[action](el)
  })
  $('app').addEventListener('input', (e) => {
    if (e.target.id === 'targetAngle') return calibration()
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
      settings[key] = Math.round(1000 * math.clamp(input.valueAsNumber, +input.min, +input.max)) / 1000
    settingsChanged(key)
  })
  window.addEventListener('pagehide', () => pause())
  window.addEventListener('blur', () => pause())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  // Advance using the old keys up to the hardware event, not a whole
  // display frame using the new keys. A quick press/release between two
  // animation frames must still move the player.
  function sampleInput(e) {
    if (phase !== 'playing' || e.repeat || e.pointerType === 'mouse') return
    const now = performance.now()
    const time = e.timeStamp
    playTo(time > 0 && time <= now && now - time < 250 ? time : now)
  }
  for (const name of ['keydown', 'keyup', 'mousedown', 'mouseup', 'wheel', 'pointerdown', 'pointerup'])
    window.addEventListener(name, sampleInput, { capture: true, passive: true })

  for (const type of ['keydown', 'keyup']) {
    window.addEventListener(
      type,
      (e) => {
        if (phase === 'playing' || mouse.pending) protectGameplayKeys(e)
      },
      { capture: true },
    )
  }
  const menus = { F2: 'agent', F3: 'mode', KeyB: 'loadout', KeyM: 'map', KeyO: 'settings', KeyP: 'pause' }
  window.addEventListener('keydown', (e) => {
    const k = e.code
    if (k === 'Escape') {
      // Some browsers report lock loss just before the same Esc keydown.
      if (e.repeat || (phase === 'paused' && performance.now() - lastUnlock < 180)) return
      if (phase === 'playing' || mouse.pending) pause()
      else if (panel) back()
      return
    }
    if (mouse.pending) return
    if (k === 'AltLeft' || k === 'AltRight') {
      if (phase === 'playing' && windowed) mouseInside = false
      return
    }
    if (e.metaKey || e.altKey || e.isComposing || (e.ctrlKey && phase !== 'playing')) return
    if (panel) {
      if (panel === 'mouse' && k === 'KeyL' && !e.repeat) {
        e.preventDefault()
        start()
        return
      }
      if (k === 'Enter' && panel === 'calibration' && e.target.id === 'targetAngle') {
        e.preventDefault()
        if (!e.repeat) actions.applyAngle()
        return
      }
      if (menus[k] === panel && !e.repeat && !e.target.matches('input')) {
        e.preventDefault()
        back()
      } else if (k === 'Tab') {
        const focus = [...$('dialog').querySelectorAll('button:not([hidden]),input,[tabindex="0"]')]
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
    if (menus[k] || k === 'Space' || k === 'Tab' || k.startsWith('Arrow')) e.preventDefault()
    if (e.repeat || (!player.hp && k !== 'KeyP')) return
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
      if (k !== 'Enter' && k !== 'Space') pressed.add(k)
      start()
      return
    }
    if (!activeInput()) return
    if (k === 'KeyK') return measure()
    if (measuring) return
    if (k === 'Space') jump()
    if (k === 'KeyT') {
      fireHeld = false
      returnDesk()
      return
    }
    if (
      k === 'KeyY' &&
      s.slot === 3 &&
      !skillsNow.armed &&
      !skillsNow.lock &&
      (swapTime || (s.cooldown > 0 && s.cooldown < 0.15))
    ) {
      tide.queue = 'inspect'
      return
    }
    if (k === 'KeyY' && !s.reload && !swapTime && !skillsNow.lock && !skillsNow.armed && !s.burstLeft) {
      queuedTap = ''
      aim = false
      if (s.slot === 3) {
        if (!s.cooldown && !fireHeld && !heavyHeld) inspectTide()
      } else {
        sound.stopAction()
        motion.reload = 0
        motion.replay = null
        motion.inspect = Number.EPSILON
        sound.play('inspect', { slot: s.slot })
      }
    }
    if (k === 'KeyR') reload()
    if (k === 'KeyZ' && aim) toggleZoom()
    if (k === 'KeyF') interact()
    if (
      k === 'KeyG' &&
      !skillsNow.armed &&
      body.grounded &&
      marker.put(s.slot, camera.position, body.height, yaw, motion.weaponId, motion.legacySkin)
    ) {
      equip([1, 2, 3].find((id) => !marker.missing(id)))
      sound.play('interact')
    }
    if (k === 'KeyL' && windowed) {
      pause()
      windowed = false
      start()
      return
    }
    if (k === 'Tab') $('app').classList.add('stats-open')
    if (/^Digit[123]$/.test(k)) equip(+k.slice(-1), true)
    const i = skills.findIndex((skill) => k === 'Key' + skill.key)
    if (i >= 0) cast(i)
    pressed.add(k)
  })
  window.addEventListener('keyup', (e) => {
    pressed.delete(e.code)
    if (phase === 'playing' && (e.code === 'AltLeft' || e.code === 'AltRight')) {
      mouseInside = false
    }
    if (e.code === 'KeyC') {
      clouds.release()
      skillsNow.guiding = motion.cloudSteering = false
    }
    if (e.code === 'Tab') $('app').classList.remove('stats-open')
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!activeInput() || measuring || !e.deltaY || e.metaKey || e.altKey) return
      if (e.ctrlKey && !pressed.has('ControlLeft') && !pressed.has('ControlRight')) return
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      if (settings.wheelJump === (e.deltaY > 0 ? 1 : 2)) {
        jump()
        return
      }
      // One slot per wheel notch/short touchpad gesture. Equipping itself
      // does not lock out quick decisions to switch back.
      const time = performance.now()
      const elapsed = time - lastWheel
      lastWheel = time
      if (elapsed < 100) return
      if (aim && toggleZoom()) return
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
  function syncCamera() {
    const kick = offsets(control, motion.ads, settings.error)
    camera.rotation.set(math.clamp(pitch + kick.pitch, -1.553, 1.553), yaw + kick.yaw, 0, 'YXZ')
    view.project(motion)
    return kick
  }
  function resetAim() {
    releaseKick(control)
    motion.shotAge = motion.shotGap = Infinity
    motion.shotCount = 0
    motion.shotLean = 0
    motion.shotAlternate = false
    control.adsProgress = motion.ads = motion.optical = 0
    syncCamera()
  }
  function currentError(w = equipped(s)) {
    return dispersion(control, motion, body.grounded, equipped(s).speed ?? speed(3), settings.error, w)
  }
  function turn(dx, dy) {
    yaw -= dx
    pitch = math.clamp(pitch - dy, -1.553, 1.553)
    motion.swayX = math.clamp(motion.swayX + dx * 6, -1, 1)
    motion.swayY = math.clamp(motion.swayY + dy * 6, -1, 1)
    // The render and shot paths apply the newest input directly.
  }
  function look(dx, dy, isTouch = false) {
    const scale = turnScale(settings, motion.optical, isTouch, motion.zoom, motion.sniper)
    if (measuring) measuredAngle += (dx * scale * 180) / Math.PI
    turn(dx * scale, dy * scale)
  }
  function jump() {
    requestJump(body)
  }
  function reload() {
    if (skillsNow.armed || swapTime || skillsNow.lock || s.burstLeft || motion.reload) return
    // In free practice infinite ammunition would otherwise hide the entire
    // animation. This preview only drives the pose; any action cancels it.
    if (
      settings.unlimited &&
      s.slot !== 3 &&
      !s.cooldown &&
      !s.reload &&
      !s.finished &&
      !fireHeld &&
      practice(s.mode)
    ) {
      aim = false
      motion.inspect = 0
      sound.stopAction()
      queuedTap = ''
      motion.reloadDuration = view.replay(motion, 'reload', clock) ?? equipped(s).refill
      motion.reload = Number.EPSILON
      equipCue('reload')
      return
    }
    if (beginReload(s, settings.unlimited)) {
      queuedTap = ''
      motion.reloadDuration = s.reloadDuration
      if (feedsIndividually(equipped(s))) motion.replay = null
      else view.replay(motion, 'reload', clock)
      if (settings.toggleADS) aim = false
      motion.inspect = 0
      sound.stopAction()
      equipCue('reload')
      if (s.resupplying) hud.toast('备弹不足 · 自动补给')
    }
  }
  function inspectTide() {
    if (tide.clip !== 'inspect') sound.stopAction()
    startTrack(tide, 'inspect', tideCue)
  }
  function tideCue(name, side, clip) {
    const reversing =
      (clip === 'draw' && name === 'tideCatch') ||
      (clip === 'light' && tide.stroke === 2 && (name === 'tideLight' || name === 'contact'))
    const pan = side * mirror() * (reversing ? -1 : 1)
    if (name !== 'contact') {
      sound.play(name, {
        pan: pan * (name === 'tideCatch' ? 0.35 : 0.46),
        clip,
        turn: Math.floor(tide.turns + 0.5),
        stroke: tide.stroke,
        tier: tide.tier || 1,
        level: name === 'tideOrbit' ? 0.72 : 1,
      })
      return
    }
    if (s.slot !== 3 || skillsNow.armed || s.finished) return
    // Use the view and targets at the animated crossing, not at button-down.
    syncCamera()
    const type = clip === 'heavy' ? 'heavy' : 'slash'
    const dock = surface.outdoor && !hud.imported.map && board.hit(camera, 0, 0, type)
    if (dock) {
      s.shots++
      s.hits++
      sound.play('hit', { fx: type })
      hud.feedback(dock.feedback, s.combo)
      hud.update(s, skillsNow, motion)
      return
    }
    const hit = field.cast(0, 0, meleeReach, type)
    const target = hit?.object?.userData.bot
    const result = registerHit(s, target, hit?.object?.userData.zone, type, hit)
    if (result) feedback(result, hit, type, pan)
    hud.update(s, skillsNow, motion)
  }
  function feedback(result, hit, fx, side) {
    if (!result.hit) {
      field.miss(fx, side)
      return
    }
    field.impact(hit, result.down, fx, side)
    sound.play(result.head ? 'head' : 'hit', { fx })
    if (result.down) {
      sound.play('down', { combo: s.combo, head: result.head, slot: s.slot })
    }
    hud.feedback(result, s.combo)
  }
  function toggleZoom() {
    if (motion.weaponId !== 'operator' || skillsNow.armed) return false
    motion.zoom = motion.zoom === 5 ? 2.5 : 5
    return true
  }
  function secondary(toggle) {
    if (skillsNow.armed || s.slot === 3) return pressAction(true)
    const w = equipped(s)
    if (w.id === 'classic' || w.id === 'bucky') return pressAction(true)
    if (w.zoom === 1) return
    if (motion.inspect || motion.reload) sound.stopAction()
    motion.inspect = motion.reload = 0
    if (!s.reload && !swapTime) motion.replay = null
    if (toggle && aim && w.id === 'operator' && motion.zoom < 5) toggleZoom()
    else {
      if (!aim) motion.zoom = w.zoom
      aim = toggle ? !aim : true
    }
    if (!aim && queuedTap === 'burst') queuedTap = ''
    $('aim').classList.toggle('active', aim)
  }
  function pressAction(alt = false) {
    // A short tap just before the end of a draw survives mouse-up. Never
    // queue ordinary inter-shot inputs, or carry a tap into another slot.
    if (skillsNow.armed) {
      // Do not lose a very short tap near the end of a summon or single
      // throw. Only one pending action can be held and switching clears it.
      const wait = Math.max(skillsNow.lock, s.cooldown)
      if (wait > 0 && wait <= 0.065) {
        queuedTap = alt ? 'alt' : 'primary'
        return
      }
    }
    if (!skillsNow.armed && s.slot !== 3) {
      const w = equipped(s)
      // Holding a single-shot button during cooldown must not schedule
      // a surprise shot when the cooldown expires.
      if (!w.auto || (w.burst && aim)) fireHeld = false
      if (alt && w.alternate && s.cooldown > 0 && s.cooldown <= w.alternate.queue &&
          !swapTime && !s.reload && !skillsNow.lock && (s.ammo || settings.unlimited)) {
        queuedTap = 'alt'
        return
      }
    }
    if (s.slot !== 3 && swapTime > 0 && swapTime <= 0.065 && !skillsNow.lock) {
      if (!s.ammo && !settings.unlimited) return
      queuedTap = alt ? 'alt' : 'primary'
      return
    }
    if (!skillsNow.armed && s.slot === 3) {
      if (alt) heavyHeld = true
      if (s.cooldown > 0 && s.cooldown <= 0.105 && !skillsNow.lock) tide.queue = alt ? 'heavy' : 'light'
      else tide.queue = ''
    }
    fire(alt)
  }
  function fire(alt = false) {
    if (!activeInput() || measuring || s.cooldown > 0 || skillsNow.lock > 1e-9) return
    const w = equipped(s)
    const storm = skillsNow.armed
    if (!storm && s.slot === 3) {
      motion.inspect = 0
      sound.stopAction()
      s.cooldown = startTrack(tide, alt ? 'heavy' : 'light')
      return
    }
    if (!storm && s.reload && !feedsIndividually(w)) return
    if (!storm && !s.ammo && !settings.unlimited) return
    const group = !storm && w.burst && (aim || s.burstLeft)
    if (group && !s.burstLeft && motion.ads < 1 - 1e-9 && !s.reload) {
      // Only one group is queued through the transition, even on a short tap.
      queuedTap = 'burst'
      fireHeld = false
      return
    }
    const burst = !storm && alt && w.id === 'classic'
    const air = !storm && alt && w.id === 'bucky'
    let type = storm ? 'storm' : air ? 'buckyPod' : w.id
    const profile = burst ? w.alternate : w
    let count = storm ? (alt ? skillsNow.blades : 1)
      : burst ? Math.min(profile.pellets, settings.unlimited ? Infinity : s.ammo)
        : air ? 1 : w.pellets
    const kick = syncCamera()
    const error = currentError(profile)
    if (storm) s.cooldown = startVolley(skillsNow, motion, alt)
    else {
      if (!spendRound(s, settings.unlimited, group ? 1 : w.burst ? 0 : motion.ads, alt)) return
      motion.recoil = 1
      view.prop.fire()
      if (!w.auto || group) fireHeld = false
    }
    if (alt) fireHeld = false
    if (motion.inspect || motion.reload) sound.stopAction()
    motion.inspect = motion.reload = 0
    motion.replay = null
    sound.play(storm ? 'blade' : 'pulse', {
      weaponId: w.id,
      legacySkin: motion.legacySkin,
      burst: storm ? alt : burst,
      count,
      slot: s.slot,
      outdoor: surface.outdoor,
      pan: storm ? motion.volleySide * 0.28 * mirror() : 0,
    })
    let down = false, command, split
    const offset = Math.random() * Math.PI * 2
    const scatter = !storm && w.pellets > 1
    let attempted = false, feedbackHit = false
    camera.updateMatrixWorld()
    for (let n = 0; n < count; n++) {
      const phi = offset + n * 2.4
      const extra = n && storm ? 0.061 * (0.6 + Math.random() * 0.4) : 0
      const pod = type === 'buckyPod'
      // The projected pod already includes movement. Its separated samples
      // start there, with their own spread and no second movement penalty.
      const radius = pod ? error.movement : split
        ? (settings.error ? w.splitSpread * (1 - motion.crouch * (1 - w.crouchScale)) * Math.PI / 180 : 0)
        : error.radius
      const distribution = (scatter || burst) && !pod
        ? Math.sqrt((n + Math.random()) / count)
        : sampleRadius(Math.random(), error.movement)
      const spread = storm ? extra : distribution * radius
      const { dx, dy } = projectError(
        camera,
        kick.dx + spread * Math.cos(phi),
        kick.dy + spread * Math.sin(phi),
      )
      const limit = pod ? splitDistance : scatter ? 50 : Infinity
      const ring = surface.outdoor && !hud.imported.map && board.hit(camera, dx, dy, type, split, limit)
      const hit = !ring && field.cast(dx, dy, Math.min(100, limit), type, split)
      if (pod && !ring && !hit && !field.blocked()) {
        type = 'buckyAir'
        split = { dx, dy }
        count = 5
        n = -1
        continue
      }
      // Use the nearest surface along the spread-adjusted ray. Complete
      // the entire volley before applying at most one panel command.
      const button = !storm && !ring && !hit && field.deskCommand()
      if (button) {
        if (button !== 'display') command ??= button
        field.miss()
        continue
      }
      const bot = hit?.object?.userData.bot,
        zone = hit?.object?.userData.zone
      const result = registerHit(s, bot, zone, type, hit, scatter)
      if (!result) break
      attempted = true
      if (ring) {
        if (!scatter) s.hits++
        if (!feedbackHit) sound.play('hit')
        feedbackHit = true
        if (!ring.kind) hud.ring(ring)
        else if (ring.feedback) hud.feedback(ring.feedback, s.combo)
        if (ring.kind === 'control') break
      } else {
        if (!scatter || !feedbackHit || result.down) {
          feedback(result, hit, storm ? 'storm' : undefined, motion.volleySide * mirror())
          if (result.hit) feedbackHit = true
        }
        if (result.down) down = true
      }
    }
    // A scatter pattern consumes one attempt. Missed pellets in a hit must
    // neither reset the streak nor flood the audio mixer with confirmations.
    if (scatter && attempted) {
      s.shots++
      if (feedbackHit) s.hits++
      else s.combo = 0
    }
    if (!storm) {
      // Record the error that was actually sampled, before adding this impulse.
      hud.sample(error)
      if (settings.error)
        impulse(control, s.slot, motion.ads, motion.crouch, Math.random, profile, body.grounded, !!group)
      motion.shotGap = motion.shotAge
      motion.shotCount = motion.shotGap <= 1.5 / w.rate ? motion.shotCount + 1 : 1
      motion.shotAge = 0
      motion.shotAlternate = alt
      motion.shotLean = settings.error ? horizontalKick(control) / 1.54 : 0
      afterShotSight(control, motion, w, s)
      syncCamera()
    }
    if (storm) {
      expend(skillsNow, alt, down)
      if (down && !alt) {
        motion.returnPulse = 1
        sound.play('stormReturn')
      }
      // Let the final throw play out before bringing the old loadout back.
      if (!skillsNow.armed) fireHeld = false
    }
    if (command) terminal(command)
    hud.update(s, skillsNow, motion)
  }
  document.addEventListener('mousemove', (e) => {
    if (!activeInput() || touch) return
    if (mouse.held) return look(e.movementX, e.movementY)
    if (!windowed) return
    if (e.target !== canvas || e.altKey) {
      mouseInside = false
      return
    }
    // Explicit window mode never hides the cursor or adds edge acceleration.
    if (mouseInside) look(e.clientX - pointerX, e.clientY - pointerY)
    pointerX = e.clientX
    pointerY = e.clientY
    mouseInside = true
  })
  canvas.addEventListener('mouseleave', () => {
    mouseInside = false
    if (phase === 'playing' && windowed) pause()
  })
  // Mouse events report each button independently, even while the other is held.
  canvas.addEventListener('mousedown', (e) => {
    if (mouse.pending || e.sourceCapabilities?.firesTouchEvents) return
    if (phase === 'lobby' && e.button === 0) {
      touch = false
      start()
      return
    }
    if (!activeInput() || measuring || e.altKey || e.metaKey) return
    if (e.button === 2) return secondary(settings.toggleADS)
    if (e.button !== 0) return
    fireHeld = true
    pressAction()
  })
  function dragLook(e) {
    if (drag?.id !== e.pointerId || !activeInput() || mouse.held) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.distance += Math.hypot(dx, dy)
    look(dx, dy, true)
    drag.x = e.clientX
    drag.y = e.clientY
  }
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) heavyHeld = false
    if (e.button === 2 && !settings.toggleADS) {
      if (queuedTap === 'burst') queuedTap = ''
      aim = false
      $('aim').classList.remove('active')
    }
    if (e.button === 0) fireHeld = false
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || mouse.pending) return
    e.preventDefault()
    if (phase === 'lobby') {
      touch = true
      start()
      return
    }
    if (!activeInput() || mouse.held) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
  })
  canvas.addEventListener('pointermove', dragLook)
  canvas.addEventListener('pointerup', (e) => {
    if (drag?.id === e.pointerId) {
      if (drag.distance < 5) fire()
      drag = null
    }
  })
  canvas.addEventListener('pointercancel', (e) => {
    if (drag?.id === e.pointerId) drag = null
  })
  // Touch steering uses the same press/release edges as the C key.
  const cloudButton = document.querySelector('[data-ability="0"]')
  cloudButton.addEventListener('pointerdown', (event) => {
    if (!activeInput() || event.button !== 0) return
    cloudButton.setPointerCapture(event.pointerId)
    pressed.add('KeyC')
    cast(0)
  })
  cloudButton.addEventListener('lostpointercapture', () => {
    pressed.delete('KeyC')
    clouds.release()
    skillsNow.guiding = motion.cloudSteering = false
  })
  for (const action of ['aim', 'fire', 'reload', 'jump', 'stick']) {
    const el = $(action)
    el.addEventListener('pointerdown', (e) => {
      if (!activeInput()) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      if (action === 'aim') return secondary(true)
      if (action === 'fire') {
        fireHeld = true
        pressAction()
      }
      if (action === 'reload') reload()
      if (action === 'jump') {
        pressed.add('Space')
        jump()
      }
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
        if (activeInput() && el.hasPointerCapture(e.pointerId)) moveStick(e)
      })
    el.addEventListener('lostpointercapture', () => {
      if (action === 'aim') heavyHeld = false
      if (action === 'jump') pressed.delete('Space')
      if (action === 'fire') fireHeld = false
      if (action === 'stick') {
        stickX = stickY = 0
        el.firstElementChild.style.transform = ''
      }
    })
  }

  function move(dt, delay) {
    const key = (k) => Number(pressed.has(k))
    const right = key('KeyD') - key('KeyA') + stickX
    const forward = key('KeyW') - key('KeyS') + stickY
    const ducking = key('ControlLeft') || key('ControlRight') || key('KeyV')
    const walk = key('ShiftLeft') || key('ShiftRight')
    const boost = skillsNow.dash > 0
    const keySpeed = walk ? 0.24 : 1.52
    turn(
      (key('ArrowRight') - key('ArrowLeft')) * keySpeed * dt,
      (key('ArrowDown') - key('ArrowUp')) * keySpeed * dt,
    )
    const w = equipped(s)
    const scoped = advanceSight(control, motion, w, aim && !skillsNow.armed, Math.max(delay, s.reload ? dt : 0), dt)
    motion.wind = math.damp(motion.wind, boost ? 1 : 0, boost ? 30 : 22, dt)
    motion.sprint = math.damp(motion.sprint, boost && !aim ? 1 : 0, 11, dt)

    const slot = skillsNow.armed ? 3 : s.slot
    const p = camera.position
    const result = movePlayer(
      body,
      p,
      skillsNow,
      {
        right,
        forward,
        yaw,
        ducking,
        glide: pressed.has('Space'),
        walk,
        maxSpeed: speed(slot, walk, ducking, scoped, false, w),
        airSpeed: speed(slot, walk, false, scoped, false, w),
        obstacles: hud.imported.map ? [] : field.obstacles(),
        customMap: !!hud.imported.map,
      },
      dt,
    )
    control.crouchProgress = body.crouchProgress
    motion.crouch = result.crouch
    if (result.dashResumed) {
      motion.dashTime = 0
      motion.dashStopped = false
      sound.play('wind', { pan: motion.dashX * 0.52 })
    }
    if (result.dashStopped) {
      motion.dashStopped = true
      motion.wind = 0
    }
    // Never use the low-pass filtered hand animation for accuracy.
    const runningSpeed = slot === 3 ? speed(3) : w.speed
    motion.velocity = control.velocity = result.speed
    control.landing = Math.max(
      0,
      result.landed ? settleAfterLanding - result.sinceLanding : control.landing - dt,
    )
    motion.stability =
      skillsNow.armed || slot === 3
        ? '—'
        : !body.grounded
          ? '空中'
          : control.landing
            ? '落地'
            : result.speed > runningSpeed * movementThreshold(w)
              ? '移动'
              : '稳定'
    const lateral = (body.vx * Math.cos(yaw) - body.vz * Math.sin(yaw)) / runningSpeed
    motion.strafe = math.damp(motion.strafe, math.clamp(lateral, -1, 1), 29, dt)
    motion.moving = math.damp(motion.moving, Math.min(1, result.speed / runningSpeed), 35, dt)
    motion.land = Math.max(0, result.landed ? 1 - result.sinceLanding / 0.17 : motion.land - dt / 0.17)
    motion.airborne = math.damp(motion.airborne, body.grounded ? 0 : 1, 15, dt)
    skillsNow.drift = result.drifting
    p.y = result.eyeHeight
    if (result.jumped) sound.play('jump', surface)
    surface = surfaceAt(p.x, p.z, body.height)
    sound.ambience(true, surface.outdoor, skillsNow.drift)
    if (result.landed) {
      sound.play('land', { ...surface, level: math.clamp(0.45 + result.landingSpeed * 0.067, 0.55, 1) })
      step = 0
    }
    if (resolveFall(player, result)) {
      if (!player.hp) return die()
      sound.play('hurt', { level: 0.6 + 0.004 * player.loss })
    }
    if (body.grounded && !boost && !result.landed) {
      // Keep the last gait while braking if Shift and movement end together.
      if (right || forward) quietStep = !!(walk || ducking)
      step += result.distance
      motion.stride += result.distance
      if (step >= stepLength) {
        step -= stepLength
        sound.play('step', { ...surface, quiet: quietStep })
      }
    }
  }

  function timers(dt) {
    const prevReload = s.reload,
      prevTime = Math.floor(s.elapsed)
    const event = advance(s, dt)
    if (event === 'end') finish()
    if (event === 'spawn') field.spawn()
    if (event === 'expired') {
      field.expire()
      sound.play('last')
    }
    if (prevReload && !s.finished) {
      const duration = motion.reloadDuration
      const from = duration - prevReload, to = duration - s.reload
      if (!individualReloadCues(motion, from, to, equipCue))
        reloadCues(s.slot, from, to, equipCue, duration)
      if (!s.reload) equipCue('ready')
    }
    if (limits[s.mode] && Math.floor(s.elapsed) !== prevTime && s.elapsed >= limits[s.mode] - 5)
      sound.play('last')
    if (player.hp && !s.ammo && !s.reload && !s.cooldown && s.slot !== 3) reload()
  }
  function simulate(dt) {
    const delay = sightDelay(equipped(s), s, motion, swapTime, skillsNow.lock)
    timers(dt)
    clock += dt
    tickLife(dt)
    if (!player.hp) {
      field.update(dt, clock, s.elapsed)
      return
    }
    const previousShot = motion.shotAge
    motion.shotAge += dt
    cycleCues(motion, previousShot, motion.shotAge, equipCue)
    control.time += dt
    swapTime = Math.min(s.cooldown, Math.max(0, swapTime - dt))
    projectEquip(motion, swapTime, equipCue)
    const wasDashing = skillsNow.dash > 0
    const finishing = motion.volleyCount && !skillsNow.armed
    move(dt, delay)
    if (!player.hp) return
    syncCamera()
    advanceSkills(
      skillsNow,
      motion,
      clouds,
      dt,
      pressed.has('KeyC'),
      wasDashing,
      sound.play,
    )
    if (finishing && !motion.volleyCount) beginEquip(s.slot)
    // Trigger at the boundary, without charging this frame to the new dash.
    const buffered = takeSkills(motion, dt)
    if (buffered) for (const input of buffered) cast(input.index, input)
    if (s.slot !== 3 && motion.inspect && !aim && !s.reload) {
      const prev = motion.inspect
      motion.inspect += dt / inspectDuration[s.slot]
      inspectCues(s.slot, prev, motion.inspect, equipCue)
    }
    if (s.slot !== 3 && (motion.inspect >= 1 || aim || s.reload)) motion.inspect = 0
    if (settings.unlimited && motion.reload > 0 && s.slot !== 3 && !s.reload && !skillsNow.lock && !aim) {
      const duration = motion.reloadDuration
      const prev = motion.reload * duration
      reloadCues(s.slot, prev, prev + dt, equipCue, duration)
      motion.reload = (prev + dt) / duration
      if (motion.reload >= 1) {
        motion.reload = 0
        equipCue('ready')
      }
    } else motion.reload = s.reload ? 1 - s.reload / s.reloadDuration : 0
    motion.recoil = math.damp(motion.recoil, 0, 19, dt)
    field.update(dt, clock, s.elapsed)
    advanceTrack(tide, dt, tideCue)
  }
  function untilReady() {
    if (!player.hp) return Infinity
    const event = tideTimings[tide.clip]?.cues[tide.index]
    const next = event ? event[0] - tide.time : Infinity
    const buffered = motion.queuedSkill?.delay ?? Infinity
    const w = equipped(s)
    const burstDelay = aim && w.burst && !s.burstLeft && !skillsNow.armed
      ? Math.max(s.reload, swapTime, skillsNow.lock) + (1 - control.adsProgress) * aimTime(w) : 0
    const remaining =
      fireHeld || heavyHeld || queuedTap || tide.queue || s.burstLeft
        ? Math.max(s.cooldown, s.reload, skillsNow.lock, burstDelay)
        : Infinity
    const stow = motion.volleyCount && !skillsNow.armed ? s.cooldown : Infinity
    return Math.min(
      next,
      buffered,
      motion.cloudDelay || Infinity,
      skillsNow.dash || Infinity,
      stow || Infinity,
      remaining,
    )
  }
  function repeatAction() {
    if (s.burstLeft) return fire()
    if (queuedTap) {
      const alt = queuedTap === 'alt'
      queuedTap = ''
      fire(alt)
    } else if (tide.queue === 'inspect' && !fireHeld && !heavyHeld) {
      inspectTide()
    } else fire(tide.queue ? tide.queue === 'heavy' : heavyHeld)
  }
  function playTo(now) {
    if (!running() || now <= lastPlay) return
    const hadWind = skillsNow.tailwind > 0
    const delta = (now - lastPlay) / 1000
    lastPlay = now
    // Long system stalls count against a challenge, but never replay a
    // backlog of held clicks or move the player across the entire map.
    if (delta > 0.15) {
      // A stalled renderer cannot advance recovery past a pending contact.
      const frozen = tide.clip && s.slot === 3 ? s.cooldown : 0
      timers(delta - 0.15)
      tickLife(delta - 0.15)
      advanceTailwind(skillsNow, delta - 0.15)
      if (frozen && tide.clip) s.cooldown = frozen
      motion.shotAge += delta - 0.15
      control.time += delta - 0.15
    }
    playInterval(Math.min(delta, 0.15), simulate, untilReady, repeatAction)
    if (hadWind && !skillsNow.tailwind) sound.tailwind(0)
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
    // The RAF timestamp can precede a DOM event already consumed in this
    // frame. Use one monotonic clock for gameplay and event timestamps.
    const sim = panel ? 0 : Math.min(0.1, delta)
    if (phase === 'playing') {
      playTo(performance.now())
      sound.sync(motion.replay, clock)
      motion.charge = s.capacity ? s.ammo / s.capacity : 1
      hud.update(s, skillsNow, motion)
    } else if (phase === 'lobby') {
      clock += sim
      field.update(sim, clock, 0)
    }
    syncCamera()
    motion.storm = math.damp(motion.storm, skillsNow.armed ? 1 : 0, 13, sim)
    motion.blades = skillsNow.blades
    if (s.slot === 3) projectTrack(tide, motion)
    marker.update(clock)
    motion.swayX = math.damp(motion.swayX, 0, 10, sim)
    motion.swayY = math.damp(motion.swayY, 0, 10, sim)
    const firearm = !skillsNow.armed && s.slot !== 3
    const error = firearm ? currentError() : null
    hud.sights(firearm ? equipped(s) : null, motion, error, camera)
    if (phase === 'playing') {
      const spawn = field.takeSpawnCue()
      if (spawn) sound.play('spawn', spawn)
      const dropped = marker.near(camera.position)
      hud.live(
        skillsNow,
        measuring
          ? '水平移动鼠标　' + Math.abs(measuredAngle).toFixed(2) + '°　再按 K 结束'
          : s.mode === 'reflex' && !s.round
            ? '准备　' + s.delay.toFixed(1) + ' s'
            : dropped
              ? 'F　拾取 ' + hud.loadoutName(dropped - 1)
              : !hud.imported.map && board.near(camera)
                ? 'F　清空环靶记录'
                : '',
        motion,
        report || s,
      )
    }
    view.refresh(report || s, settings, phase)
    if (!hud.imported.map) board.update(sim, clock)
    const fx = vitalEffects(player)
    hud.damage(fx)
    view.render(sim, clock, motion, fx)
    motion.stride = 0
  }
  settingsChanged()
  home()
  await Promise.all(s.loadout.map(item => view.prepare(item, settings.legacySkin)))
  frame(performance.now() + 34)
  $('loading').remove()
}

boot().catch((error) => {
  console.error(error)
  $('loading').innerHTML =
    '<div><strong>RANGE</strong> <i>19</i><p>无法加载三维场景，请在启用 WebGL 2 的浏览器中打开。</p><button class="action primary" style="width:100%">重新加载</button></div>'
  $('loading').querySelector('button').onclick = () => location.reload()
})
