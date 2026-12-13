import { icon } from './icons.js'
import { modes, formatTime, percent, refill, lifetimes, difficulty, limits, second } from './training.js'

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

  <div class="performance">Client FPS: <span id="fps">—</span></div>
  <div class="range-info">
    <button id="mode" data-action="mode" aria-label="切换训练模式">
      <strong>射击靶场 <small>SHOOTING RANGE</small></strong>
      <span>挑战 <b id="modeName"></b></span>
      <span>机器人护甲 <b id="armored">关闭</b></span>
      <span>无限弹药 <b id="infinite">开启</b></span>
      <span id="configure">按 [F3] 变更训练设置</span>
    </button>
    <button class="shortcut" data-action="equipment">按 <kbd>F2</kbd> 切换装备</button>
    <button class="shortcut" id="go" data-action="start" aria-label="开始训练"><kbd>↵</kbd> 开始训练</button>
  </div>
  <div class="score">
    <span>击破 <b id="kills">0</b></span><b id="clock">00:00</b>
    <span>命中率 <b id="rate">0%</b></span>
  </div>
  <div id="progress" hidden><span></span><div><i></i></div></div>
  <div class="tools">
   ${btn('sound', 'sound', '静音')}${btn('settings', 'settings', '训练设置')}${btn('full', 'expand', '全屏')}${btn('pause', 'pause', '暂停')}
  </div>
  <div class="center">
    <svg id="brackets" viewBox="0 0 120 90" fill="none" aria-hidden="true"><path d="M53 3H34L4 17V73L34 87H53M67 3H86L116 17V73L86 87H67" stroke="white" stroke-width="1.6"/><circle cx="60" cy="45" r="1.35" fill="var(--cross)"/></svg>
    <div id="crosshair" class="reticle"><i></i><i></i><i></i><i></i></div>
    <div id="marker"><i></i><i></i><i></i><i></i></div>
    <div id="hitname"></div>
    <div id="refill" hidden>换弹中<div><i></i></div></div>
  </div>
  <div id="toast" role="status"></div>

  <div class="lower">
    <div class="vital"><b>100</b></div>
    <div class="belt">
      ${[
        ['mode', 'target', 'M', '训练模式'],
        ['equip', 'bolt', 'F2', '装备'],
        ['settings', 'aim', 'O', '瞄准设置'],
        ['help', 'pause', 'Esc', '暂停与说明'],
      ]
        .map(
          ([action, ico, key, title]) =>
            `<button title="${title}" aria-label="${title}" data-action="${action}">${icon(ico)}<i></i><small>${key}</small></button>`,
        )
        .join('')}
    </div>
    <div class="ammo"><b id="ammo">25</b><span>▮▮▮</span><small id="reserve">∞</small></div>
  </div>
  <div id="caption"></div>
  <div class="touchcontrols">
    <div id="stick"><i></i></div>
    ${btn('aim', 'aim', '瞄准')}${btn('fire', 'target', '射击')}${btn('jump', 'jump', '跳跃')}${btn('reload', 'reload', '换弹')}
  </div>
</section>
<div id="modal" hidden><section id="dialog" role="dialog" aria-modal="true" aria-labelledby="dialogTitle"></section></div>`
export function createHUD(settings) {
  const app = $('app')
  app.insertAdjacentHTML('beforeend', hudTemplate)
  const imported = {}
  let msgId, hitId
  function sync() {
    $('armored').textContent = settings.armor ? '开启' : '关闭'
    $('infinite').textContent = settings.unlimited ? '开启' : '关闭'
    $('reserve').textContent = settings.unlimited ? '∞' : '/ 25'
    for (const slot of document.querySelectorAll('[data-asset]')) {
      const name = imported[slot.dataset.asset]
      slot.querySelector('small').textContent = name || '内置模型'
      slot.querySelector('button').hidden = !name
    }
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
    $('configure').textContent = phase === 'playing' ? '按 [F3] 变更训练设置' : '[F3] 变更训练设置'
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
      <p id="modeHint"></p>
      ${row('机器人护甲', options('armor', ['关闭', '开启'], Number(settings.armor)))}
      ${row('无限弹药', options('unlimited', ['关闭', '开启'], Number(settings.unlimited)))}
      <footer>${call('back', '完成', true)}</footer>`
      if (phase === 'paused') body += '<p class="warning">切换模式将重新开始训练。</p>'
    } else if (panel === 'equipment') {
      title = '装备与模型'
      sub = 'LOADOUT'
      body = `
      ${row('持握方向', options('left', ['右手', '左手'], settings.left))}
      ${row('外观', options('ivory', ['深色', '象牙白'], settings.ivory))}
      ${row('机器人轮廓', options('outline', ['黄色', '红色'], settings.outline))}
      <h3>本地模型</h3>
      ${[
        ['map', '训练地图'],
        ['prop', '第一人称模型'],
        ['bot', '机器人'],
      ]
        .map(
          ([role, title]) =>
            `<div class="asset" data-asset="${role}"><div><b>${title}</b><small>内置模型</small></div><button data-clear="${role}">还原</button><label>导入 GLB<input type="file" aria-label="导入${title}" accept=".glb" data-file="${role}"></label></div>`,
        )
        .join('')}
      <p id="assetMessage" role="status">仅限内嵌贴图、未压缩的 GLB 2.0。模型仅在本次页面中使用。地图应以米为单位，Y 轴向上，出生点 (0, 1.66, 12)，朝向 −Z。</p>
      <footer>${call('back', '完成', true)}</footer>`
    } else if (panel === 'settings') {
      title = '训练设置'
      sub = 'SETTINGS'
      body = `<div class="settings">
      ${range('瞄准灵敏度', 'sensitivity', settings.sensitivity, 0.1, 3, 0.05)}
      ${range('游戏音量', 'volume', settings.volume, 0, 100, 1)}
      ${row('画面质量', options('quality', ['流畅', '均衡', '高清'], settings.quality))}
      ${row('开镜方式', options('toggleADS', ['按住', '切换'], Number(settings.toggleADS)))}
      ${row('准星颜色', `<div class="swatches">${symbols.map((c, i) => `<button data-setting="reticle" data-value="${i}" aria-label="${['薄荷绿', '白色', '黄色', '粉色'][i]}" style="--c:${c}"></button>`).join('')}<div class="sample"><div class="reticle"><i></i><i></i><i></i><i></i></div></div></div>`)}
      ${range('准星大小', 'size', settings.size, 50, 180, 5)}
      </div><div class="helpkeys">${keyhelp('W A S D', '移动')}${keyhelp('Shift', '疾跑')}${keyhelp('Space', '跳跃')}${keyhelp('C', '下蹲')}${keyhelp('右键', '瞄准')}${keyhelp('R', '换弹')}${keyhelp('Y', '检视')}${keyhelp('F', '连发')}${keyhelp('M', '模式')}</div>
      <footer>${call('defaults', '恢复默认')}${call('equipment', '装备与模型')}${call('back', '完成', true)}</footer>`
    } else {
      const end = panel === 'result'
      title = end ? '训练完成' : '训练暂停'
      sub = end ? 'SESSION REPORT' : 'PAUSED'
      body = `<div class="summary">${icon(mode.icon)} ${mode.title} · ${formatTime(s.elapsed)}<span>${s.hits} / ${s.shots} 命中</span></div>
        ${stats(s)}${end && record !== null ? `<p class="record">${icon('trophy')}${newRecord ? '刷新最佳成绩' : '历史最佳'}　${record}</p>` : ''}
        <footer class="menu">${end ? call('retry', '再来一次', true) : call('resume', '继续训练', true)}
        ${end ? '' : call('retry', '重新开始')}${call('mode', '切换模式')}${end ? call('home', '返回靶场') : call('settings', '训练设置')}${end ? '' : call('finish', '结束训练')}</footer>`
    }
    $('dialog').dataset.menu = panel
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
    setText($('caption'), app.dataset.phase === 'playing' ? s.hits + ' / ' + s.shots + ' 命中' : '')
    setText($('kills'), s.kills)
    setText($('rate'), percent(s.hits, s.shots) + '%')
    const secs = second(s)
    setText($('clock'), formatTime(secs))
    $('clock').classList.toggle('urgent', !!limits[s.mode] && secs <= 10)
    if (lastAmmo !== s.ammo) {
      lastAmmo = s.ammo
      setText($('ammo'), s.ammo)
      $('ammo').classList.toggle('low', s.ammo <= 5)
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
    imported,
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
