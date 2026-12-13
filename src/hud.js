import { icon } from './icons.js'
import { modes, formatTime, percent, refill, lifetimes, difficulty, capacity } from './training.js'

const $ = (id) => document.getElementById(id)
const symbols = ['#4fffd4', '#ffffff', '#ffe240', '#ff60bc']
const modeInfo = (id) => modes.find((m) => m.id === id)
const btn = (id, i, title) =>
  `<button class="square" id="${id}" data-action="${id}" aria-label="${title}" title="${title}">${icon(i)}</button>`
const keys = (letters) =>
  letters
    .split(' ')
    .map((l) => `<kbd>${l}</kbd>`)
    .join('')
const keyhelp = (k, s) => `<span>${keys(k)} <em>${s}</em></span>`
const call = (id, name, primary = false) =>
  `<button data-action="${id}" class="action ${primary ? 'primary' : ''}">${name}</button>`
const options = (key, labels, val) =>
  `<div class="options">${labels.map((l, i) => `<button data-setting="${key}" data-value="${i}" aria-pressed="${val === i}">${l}</button>`).join('')}</div>`
const row = (title, content) => `<div class="setting"><div>${title}</div>${content}</div>`
const range = (title, key, val, min, max, step) =>
  row(
    title,
    `<label><input type="range" aria-label="${title}" data-slider="${key}" min="${min}" max="${max}" step="${step}" value="${val}"><output>${val}</output></label>`,
  )
const stats = (s) =>
  `<div class="stats">${[
    ['击破', s.kills],
    ['命中率', percent(s.hits, s.shots) + '%'],
    ['爆头率', percent(s.heads, s.kills) + '%'],
    ['最高连击', s.bestCombo],
  ]
    .map(([k, v]) => `<div><b>${v}</b>${k}</div>`)
    .join('')}</div>`
const hudTemplate = `
<div id="shade"></div>
<section id="hud" aria-label="训练面板">
  <div class="brand">${icon('logo')}<div><strong>峰境靶场</strong><small>SUMMIT RANGE</small></div></div>
  <div class="score">
    <div class="stat"><span>${icon('target')}击破</span><b id="kills">0</b></div>
    <div class="clock">${icon('timer')}<b id="clock">00:00</b></div>
    <div class="stat"><span>${icon('accuracy')}命中率</span><b id="rate">0%</b></div>
  </div>
  <div id="progress" hidden><span></span><div><i></i></div></div>
  <div class="tools">
   ${btn('sound', 'sound', '静音')}${btn('settings', 'settings', '训练设置')}${btn('full', 'expand', '全屏')}${btn('pause', 'pause', '暂停')}
  </div>
  <div class="center">
    <div id="crosshair" class="reticle"><i></i><i></i><i></i><i></i></div>
    <div id="marker"><i></i><i></i><i></i><i></i></div>
    <div id="hitname"></div>
    <div id="refill" hidden>充能中<div><i></i></div></div>
  </div>
  <div id="toast" role="status"></div>
  <div class="lower">
    <button id="mode" data-action="mode" aria-label="切换训练模式">
      <span id="modeIcon">${icon('target')}</span>
      <div><strong id="modeName">自由训练</strong><small id="detail">固定靶 · 不限时</small></div>
      <span class="switch">${keys('M')}${icon('arrow')}</span>
    </button>
    <div class="launch">
      <button id="go" data-action="start">${icon('play')}开始训练<i></i></button>
      <div class="hints">${keyhelp('W A S D', '移动')}<span>${icon('mouse')}<em>射击</em></span>${keyhelp('R', '充能')}${keyhelp('Esc', '暂停')}</div>
      <div class="touchhint">左侧移动　右侧滑动瞄准</div>
    </div>
    <div id="playingHelp">${keyhelp('Esc', '暂停')}${keyhelp('M', '模式')}${keyhelp('R', '充能')}</div>
    <div class="loadout">
      <div class="ammo"><b id="ammo">25</b><span>/</span><i>∞</i></div>
      <div class="weapon"><svg aria-hidden="true" viewBox="0 0 100 30" fill="currentColor"><path d="M0 9h10v-2h9l4-4h8l2 2h14V2h12l2 3h13l3 3h19l4 4v12h-4L79 15H65l-5 12h-7l2-8H43l-5 8-10-2 5-11h-8l-2 2h-5v-3H9l-1-1H0zM45 14l-1 3h11l2-3z" fill-rule="evenodd"/></svg><span>FLUX - 02</span></div>
      <div id="cells">${'<i></i>'.repeat(capacity)}</div>
    </div>
  </div>
  <div class="touchcontrols">
    <div id="stick"><i></i></div>
    ${btn('aim', 'aim', '瞄准')}${btn('fire', 'target', '射击')}${btn('jump', 'jump', '跳跃')}${btn('reload', 'reload', '充能')}
  </div>
</section>
<div id="modal" hidden><section id="dialog" role="dialog" aria-modal="true" aria-labelledby="dialogTitle"></section></div>`
export function createHUD(settings) {
  const app = $('app')
  app.insertAdjacentHTML('beforeend', hudTemplate)
  const $cells = [...$('cells').children]
  let msgId, hitId
  function sync() {
    const muted = !settings.volume
    const sound = muted ? '打开声音' : '静音'
    $('sound').setAttribute('aria-label', sound)
    $('sound').title = sound
    $('sound').innerHTML = icon(muted ? 'mute' : 'sound')
    app.style.setProperty('--cross', symbols[settings.reticle])
    app.style.setProperty('--size', settings.size / 100)
    document.querySelectorAll('[data-setting]').forEach((b) => {
      b.setAttribute('aria-pressed', String(+b.dataset.value === Number(settings[b.dataset.setting])))
    })
    document.querySelectorAll('[data-slider]').forEach((b) => {
      const val = settings[b.dataset.slider]
      b.value = val
      b.nextElementSibling.textContent = b.dataset.slider === 'sensitivity' ? val.toFixed(2) : val + '%'
      b.style.setProperty('--fill', ((val - b.min) / (b.max - b.min)) * 100 + '%')
    })
  }
  function screen(phase, panel, s, record, newRecord = false) {
    const mode = modeInfo(s.mode)
    app.dataset.phase = phase
    $('hud').inert = !!panel
    $('modeName').textContent = mode.title
    $('modeIcon').innerHTML = icon(mode.icon)
    $('detail').textContent =
      mode.detail +
      (s.mode === 'reflex' ? ' · ' + difficulty[phase === 'lobby' ? settings.level : s.level] : '')
    $('mode').disabled = phase === 'playing'
    $('modal').hidden = !panel
    if (!panel) {
      $('dialog').replaceChildren()
      return
    }
    let title, sub, body
    if (panel === 'mode') {
      title = '训练模式'
      sub = 'SELECT MODE'
      body = `<div class="choices">${modes.map((m) => `<button data-mode="${m.id}" aria-pressed="${s.mode === m.id}">${icon(m.icon)}<div><strong>${m.title}</strong><small>${m.info}</small></div>${s.mode === m.id ? icon('check') : icon('arrow')}</button>`).join('')}</div>
      ${row('反应测试难度', options('level', difficulty, settings.level))}
      <p id="modeHint"></p>`
      if (phase === 'paused') body += '<p class="warning">切换模式将重新开始训练。</p>'
    } else if (panel === 'settings') {
      title = '训练设置'
      sub = 'SETTINGS'
      body = `<div class="settings">
      ${range('瞄准灵敏度', 'sensitivity', settings.sensitivity, 0.1, 3, 0.05)}
      ${range('游戏音量', 'volume', settings.volume, 0, 100, 1)}
      ${row('画面质量', options('quality', ['流畅', '均衡', '高清'], settings.quality))}
      ${row('无限能量', options('unlimited', ['关闭', '开启'], Number(settings.unlimited)))}
      ${row('准星颜色', `<div class="swatches">${symbols.map((c, i) => `<button data-setting="reticle" data-value="${i}" aria-label="${['薄荷绿', '白色', '黄色', '粉色'][i]}" style="--c:${c}"></button>`).join('')}<div class="sample"><div class="reticle"><i></i><i></i><i></i><i></i></div></div></div>`)}
      ${range('准星大小', 'size', settings.size, 50, 180, 5)}
      </div><div class="helpkeys">${keyhelp('W A S D', '移动')}${keyhelp('Shift', '疾跑')}${keyhelp('Space', '跳跃')}${keyhelp('C', '下蹲')}${keyhelp('右键', '瞄准')}${keyhelp('R', '充能')}</div>
      <footer>${call('defaults', '恢复默认')}${call('back', '完成', true)}</footer>`
    } else {
      const end = panel === 'result'
      title = end ? '训练完成' : '训练暂停'
      sub = end ? 'SESSION REPORT' : 'PAUSED'
      body = `<div class="summary">${icon(mode.icon)} ${mode.title} · ${formatTime(s.elapsed)}<span>${s.hits} / ${s.shots} 命中</span></div>
        ${stats(s)}${end && record !== null ? `<p class="record">${icon('trophy')}${newRecord ? '刷新最佳成绩' : '历史最佳'}　${record} 击破</p>` : ''}
        <footer class="menu">${end ? call('retry', '再来一次', true) : call('resume', '继续训练', true)}
        ${end ? '' : call('retry', '重新开始')}${call('mode', '切换模式')}${end ? call('home', '返回靶场') : call('settings', '训练设置')}${end ? '' : call('finish', '结束训练')}</footer>`
    }
    $('dialog').innerHTML =
      `<header><div><small>${sub}</small><h2 id="dialogTitle">${title}</h2></div>${btn('back', 'close', '关闭')}</header>${body}`
    $('dialog').scrollTop = 0
    sync()
    $('back').focus({ preventScroll: true })
  }
  function toast(message) {
    clearTimeout(msgId)
    $('toast').textContent = message
    $('toast').classList.add('visible')
    msgId = setTimeout(() => {
      $('toast').classList.remove('visible')
      $('toast').textContent = ''
    }, 2600)
  }
  function feedback(result, combo) {
    clearTimeout(hitId)
    $('marker').className = result.down ? 'down' : 'hit'
    $('marker')
      .getAnimations?.()
      .forEach((a) => {
        a.currentTime = 0
      })
    $('hitname').textContent = result.down
      ? (result.head ? '爆头' : '击破') + (combo > 1 ? '  ×' + combo : '')
      : ''
    $('hitname').className = result.head ? 'head' : ''
    hitId = setTimeout(() => {
      $('marker').className = ''
      $('hitname').textContent = ''
    }, 380)
  }
  const setText = (el, value) => {
    if (el.textContent !== String(value)) el.textContent = value
  }
  let lastAmmo
  function update(s) {
    setText($('kills'), s.kills)
    setText($('rate'), percent(s.hits, s.shots) + '%')
    const secs = s.mode === 'time' ? Math.ceil(60 - s.elapsed) : Math.floor(s.elapsed)
    setText($('clock'), formatTime(secs))
    $('clock').classList.toggle('urgent', s.mode === 'time' && secs <= 10)
    if (lastAmmo !== s.ammo) {
      lastAmmo = s.ammo
      setText($('ammo'), s.ammo)
      $('cells').classList.toggle('low', s.ammo <= 5)
      $cells.forEach((el, i) => el.classList.toggle('empty', i >= s.ammo))
    }
    $('progress').hidden = s.mode !== 'reflex' || app.dataset.phase !== 'playing'
    if (!$('progress').hidden) {
      setText($('progress').firstElementChild, s.round + ' / 30')
      $('progress').querySelector('i').style.transform =
        'scaleX(' + (s.delay ? 0 : Math.max(0, 1 - s.age / lifetimes[s.level])) + ')'
    }
    $('refill').hidden = !s.reload
    if (s.reload) $('refill').querySelector('i').style.transform = 'scaleX(' + (1 - s.reload / refill) + ')'
  }
  function fullscreen() {
    const active = document.fullscreenElement || document.webkitFullscreenElement
    $('full').innerHTML = icon(active ? 'collapse' : 'expand')
    $('full').title = active ? '退出全屏' : '全屏'
    $('full').setAttribute('aria-label', $('full').title)
  }
  document.addEventListener('fullscreenchange', fullscreen)
  document.addEventListener('webkitfullscreenchange', fullscreen)
  sync()
  return {
    screen,
    toast,
    feedback,
    update,
    sync: () => {
      sync()
      if ($('modeHint'))
        $('modeHint').textContent = '反应测试中，每个靶机停留 ' + lifetimes[settings.level] + ' 秒。'
    },
  }
}
