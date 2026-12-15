import { scopeMarkup, centreMarkup, createSights } from './reticle.js'
import { shopMarkup } from './shop.js'
import { silhouette } from './silhouettes.js'
import { abilityIcon, portrait, profile } from './rangeArt.js'
import { abilities, agent } from '../gameplay/catalogData.js'
import { icon } from './icons.js'
import { skills, active, dashReady, dashWindow, castTimes } from '../gameplay/controller.js'
import { vitals } from '../gameplay/vitals.js'
import {
  devices,
  initialLoadout,
  practice,
  modes,
  formatTime,
  percent,
  lifetimes,
  difficulty,
  limits,
  second,
} from '../gameplay/training.js'

const $ = (id) => document.getElementById(id)
const symbols = ['#62ffd9', '#ffffff', '#ffe240', '#ff60bc']
const modeInfo = (id) => modes.find((m) => m.id === id)
const btn = (id, i, title) =>
  `<button class="square" id="${id}" data-action="${id}" aria-label="${title}" title="${title}">${icon(i)}</button>`
const keyhelp = (keys, name) =>
  `<span>${keys
    .split(' ')
    .map((l) => `<kbd>${l}</kbd>`)
    .join('')}<em>${name}</em></span>`
const call = (id, name, primary = false) =>
  `<button data-action="${id}" class="action ${primary ? 'primary' : ''}">${name}</button>`
const options = (key, labels, values) =>
  `<div class="options">${labels.map((l, i) => `<button data-setting="${key}" data-value="${values?.[i] ?? i}">${l}</button>`).join('')}</div>`
const row = (title, content) => `<div class="setting"><div>${title}</div>${content}</div>`
const range = (title, key, min, max, step = 1) => {
  const attrs = `min="${min}" max="${max}" step="${step}"`
  const output =
    step < 1
      ? `<input type="number" aria-label="${title}数值" data-number="${key}" ${attrs}>`
      : '<output></output>'
  return row(
    title,
    `<label><input type="range" aria-label="${title}" data-slider="${key}" ${attrs}>${output}</label>`,
  )
}
const stats = (s) =>
  `<div class="stats">${[
    ['击破', s.kills],
    ['命中率', percent(s.hits, s.shots) + '%'],
    ['爆头率', percent(s.heads, s.kills) + '%'],
    ['最高连击', s.bestCombo],
  ]
    .map(([k, v]) => `<div><b>${v}</b>${k}</div>`)
    .join('')}</div>`
const helpers = [
  ['W A S D', '移动'],
  ['Shift', '静步'],
  ['Ctrl/V', '下蹲'],
  ['Space', '跳跃'],
  ['左键', '发射'],
  ['右键', '开镜 / 特殊动作'],
  ['Y', '检视 · 连按加速'],
  ['Z', '冥驹切换倍率'],
  ['R', '重新装填'],
  ['1 2 3', '切换装备'],
  ['G', '放下装备'],
  ['F', '拾取 / 清空环靶'],
  ['T', '返回控制台'],
  ['C Q E X', agent.name + '技能'],
  ['M', '地图'],
  ['B', '装备'],
  ['F2', agent.name + '技能'],
  ['F3', '靶场设置'],
  ['O', '偏好设置'],
  ['Tab', '查看成绩'],
  ['L', '锁定鼠标'],
  ['K', '测量转角'],
  ['Esc P', '暂停'],
]
const cross = '<i></i><i></i><i></i><i></i>'
const hudTemplate = `
<div id="shade"></div>
<section id="hud" aria-label="训练面板">
  
  ${scopeMarkup}
  <div class="performance">客户端 FPS　<span id="fps">—</span>　<span id="inputState"></span></div>
  <div id="errorGraph" role="group" aria-label="最近 18 发射击误差" hidden>
    <div><b id="moveState">稳定</b><span id="moveSpeed">0.00 m/s</span></div>
    <div id="errorBars" aria-hidden="true">${'<i></i>'.repeat(18)}</div>
    <div class="errorKey"><span>移动</span><span>连发</span></div>
  </div>
  <div class="ribbon">
    <div class="teal"><span id="streak"></span><span id="portrait"></span><b id="countWin">0</b></div>
    <div class="notch"><span></span></div>
    <div class="coral"><b id="countLoss">0</b>${icon('target')}</div>
  </div>
  <div class="range-info">
    <button id="mode" data-action="mode" aria-label="靶场设置">
      <strong>靶场</strong>
      <span>挑战 <b id="modeName"></b></span>
      <span>机器人护甲 <b id="armored"></b></span>
      <span>无限弹药 <b id="infinite"></b></span>
      <span id="configure">按 F3 更改设置</span>
    </button>
    <button class="shortcut" data-action="agent">按 <kbd>F2</kbd> ${agent.name}技能</button>
    <button class="shortcut" id="gearMenu" data-action="loadout">按 <kbd>B</kbd> 装备选择</button>
    <button class="shortcut" id="go" data-action="start" aria-label="进入靶场"><kbd>↵</kbd> 进入靶场</button>
  </div>
  <div class="score">
    <span>击破 <b id="kills">0</b></span><b id="clock">00:00</b>
    <span>命中率 <b id="rate">0%</b></span>
    <span>爆头率 <b id="headRate">0%</b></span>
    <span>连击 <b id="bestCombo">0</b></span>
  </div>
  <div class="tools">
   ${btn('sound', 'sound', '静音')}${btn('settings', 'settings', '偏好设置')}${btn('full', 'expand', '全屏')}${btn('pause', 'pause', '暂停')}
  </div>
  <div class="center">
    ${centreMarkup}
    <div id="marker">${cross}</div>
    <div id="hitname"></div>
    <div id="refill" hidden>装填中<div><i></i></div></div>
    <div id="prompt"></div>
  </div>
  <div id="toast" role="status"></div>
  <div class="lower">
    <div class="vital" id="vital">
      <span id="shield">${icon('energy')}<b id="shieldValue"></b></span>
      <b id="energy">100</b><i id="healthLoss" aria-hidden="true"></i>
    </div>
    <div class="belt">
      ${skills
        .map(
          ({ key, icon: ico, name }, i) =>
            `<button aria-label="${name}" data-ability="${i}">${abilityIcon(ico)}<i class="ready" aria-hidden="true"></i>${key === 'E' ? '<span id="windClock" aria-hidden="true"></span>' : ''}${key === 'X' ? '<em id="bladeCount"></em>' : ''}<small>${key}</small></button>`,
        )
        .join('')}
    </div>
    <div class="ammo"><b id="ammo">25</b><span>▮▮▮</span><small id="reserve">50</small></div>
  </div>
  <div id="slots">${devices
    .slice()
    .reverse()
    .map((d) => `<div data-index="${d.id}"><span>${d.name}</span><i></i><b>${d.id}</b></div>`)
    .join('')}</div>
  <div id="caption"></div>
  <div class="touchcontrols">
    <div id="stick"><i></i></div>
    ${btn('aim', 'aim', '瞄准')}${btn('fire', 'target', '发射')}${btn('jump', 'jump', '跳跃')}${btn('reload', 'reload', '补充')}
  </div>
</section>
<div id="impact" hidden>
  <div id="wound"></div>
  <div id="blackout"></div>
  <div id="respawning" role="status" hidden>
    <b id="deathCause"></b>
    <span>正在重生</span>
    <i></i>
  </div>
</div>
<div id="modal" hidden><section id="dialog" role="dialog" aria-modal="true" aria-labelledby="dialogTitle"></section></div>`
export function createHUD(settings, player = vitals()) {
  const app = $('app')
  app.insertAdjacentHTML('beforeend', hudTemplate)
  const imported = {}
  let msgId, hitId, slotTimer
  const setText = (el, val) => {
    if (el.textContent !== String(val)) el.textContent = val
  }
  const bars = $('errorBars')
  function clearSamples() {
    for (const bar of bars.children) bar.removeAttribute('style')
  }
  function sample({ movement, repeat }) {
    if (!settings.graph) return
    // Reuse the oldest column. Full height represents 9 degrees of error.
    // A clean, fully recovered tap still gets a mark along the baseline.
    const radius = movement + repeat
    const bar = bars.firstElementChild
    bar.style.height = radius ? Math.max(5, Math.min(100, (radius * 2000) / Math.PI)) + '%' : '2px'
    if (!radius) bar.style.background = 'var(--gold)'
    else if (!movement) bar.style.background = 'var(--repeat)'
    else if (!repeat) bar.style.background = 'var(--move)'
    else {
      const split = (100 * repeat) / radius
      bar.style.background = `linear-gradient(to top, var(--repeat) ${split}%, var(--move) 0)`
    }
    bars.append(bar)
  }
  let loadout = initialLoadout()
  const legacyName = (i) => imported[['prop', 'side', 'melee'][i]] ? '自定义' : devices[i].name
  function loadoutName(i) {
    const w = loadout[i]
    const original = w.id === 'vandal' || w.id === 'classic' || i === 2
    if (original && (settings.legacySkin || i === 2 || imported[i ? 'side' : 'prop'])) return legacyName(i)
    return w.name
  }
  function sync() {
    $('errorGraph').hidden = !settings.graph
    if (!settings.graph) clearSamples()
    setText($('armored'), settings.armor ? '已启用' : '已停用')
    setText($('infinite'), settings.unlimited ? '已启用' : '已停用')
    if (!$('portrait').children.length) $('portrait').innerHTML = portrait()
    app.style.setProperty('--agent', agent.colors[0])
    app.style.setProperty('--agent-base', agent.colors[1])

    for (const slot of document.querySelectorAll('[data-asset]')) {
      const name = imported[slot.dataset.asset]
      slot.querySelector('small').textContent = name || '内置模型'
      slot.querySelector('button').hidden = !name
    }
    for (let i = 0; i < 3; i++) {
      for (const name of document.querySelectorAll('[data-index="' + (i + 1) + '"] > span'))
        setText(name, loadoutName(i))
      for (const node of document.querySelectorAll('[data-index="' + (i + 1) + '"] > i')) {
        const id = i === 2 ? 'knife' : loadout[i].id
        if (node.dataset.id !== id) {
          node.innerHTML = i === 2 ? silhouette(id) : profile(id)
          node.dataset.id = id
        }
      }
      for (const name of document.querySelectorAll('#gallery [data-slot="' + (i + 1) + '"] strong'))
        setText(name, legacyName(i))
    }
    const muted = !settings.volume
    $('sound').title = muted ? '打开声音' : '静音'
    $('sound').setAttribute('aria-label', $('sound').title)
    $('sound').innerHTML = icon(muted ? 'mute' : 'sound')
    app.style.setProperty('--cross', symbols[settings.reticle])
    app.style.setProperty('--size', settings.size / 100)
    app.style.setProperty('--line', settings.length + 'px')
    app.style.setProperty('--thick', settings.width + 'px')
    app.style.setProperty('--gap', settings.gap + 'px')
    app.style.setProperty('--dot', settings.dot)
    $('adsCross').classList.toggle('dot-only', !!settings.adsReticle)
    $('scope').classList.toggle('no-dot', !settings.scopeDot)
    document.querySelectorAll('[data-setting]').forEach((b) => {
      const v = settings[b.dataset.setting]
      b.setAttribute('aria-pressed', String(b.dataset.value === String(typeof v === 'boolean' ? +v : v)))
    })
    document.querySelectorAll('[data-slider]').forEach((b) => {
      const key = b.dataset.slider,
        val = settings[key]
      b.value = val
      if (b.nextElementSibling.matches('input')) b.nextElementSibling.value = val.toFixed(3)
      else b.nextElementSibling.textContent = val + (['volume', 'size'].includes(key) ? '%' : ' px')
      b.style.setProperty('--fill', ((val - b.min) / (b.max - b.min)) * 100 + '%')
    })
    if ($('modeHint')) {
      const timed = settings.challenge === 'reflex'
      $('levelRow').hidden = !timed
      $('modeHint').textContent = timed
        ? '依次出现 30 个目标，每个停留 ' + lifetimes[settings.level] + ' 秒。'
        : modeInfo(settings.challenge).info
    }
  }
  function screen(phase, panel, s, record, newRecord, report, lockReason) {
    loadout = s.loadout
    app.dataset.phase = phase
    $('dialog').classList.toggle('shop-open', panel === 'loadout')
    $('hud').inert = !!panel
    if (panel || phase === 'lobby') {
      clearTimeout(msgId)
      clearTimeout(hitId)
      $('streak').textContent = $('hitname').textContent = ''
      $('countWin').className = $('marker').className = ''
      $('toast').classList.remove('visible')
      $('slots').classList.remove('visible')
    }
    $('modal').hidden = !panel
    if (!panel) {
      $('dialog').replaceChildren()
      return
    }
    let title, sub, body
    if (panel === 'mouse') {
      const missing = lockReason === 'unavailable'
      const unsupported = lockReason === 'unsupported'
      title = missing ? '当前窗口不支持鼠标锁定' : unsupported ? '原始输入不可用' : '鼠标尚未锁定'
      sub = 'INPUT　/　PAUSED'
      const message = {
        unavailable: '请用桌面浏览器直接打开本页，或选择窗口模式。',
        unsupported: '可以切换到标准输入继续，灵敏度数值保持不变。',
        focus: '请将训练页切到前台，再点击锁定。若仍无法锁定，请用桌面浏览器直接打开本页。',
        retry: '训练已暂停。请稍等片刻，点击下方按钮或按 L 重试。下次可按 P 暂停和继续。',
      }[lockReason]
      body = `<p>${message}</p><p>窗口模式会显示光标，移出画面时自动暂停。</p>
        <footer>${call('windowMode', '窗口模式', missing)}${missing ? '' : unsupported ? call('standardMouse', '使用标准输入', true) : call('resume', '锁定鼠标并继续', true)}</footer>`
    } else if (panel === 'mode') {
      title = '靶场设置'
      sub = 'F3　/　TRAINING'
      body = `<div class="choices">${modes
        .filter((m) => !practice(m.id))
        .sort((a, b) => Number(b.id === 'reflex') - Number(a.id === 'reflex'))
        .map(
          (m) =>
            `<button data-setting="challenge" data-value="${m.id}">${icon(m.icon)}<div><strong>${m.title}</strong><small>${m.detail}</small></div></button>`,
        )
        .join('')}</div>
      <p id="modeHint"></p>
      <div id="levelRow">${row('挑战难度', options('level', difficulty))}</div>
      ${row('自由练习数量', options('count', ['1 靶', '5 靶', '10 靶'], [1, 5, 10]))}
      ${row('机器人移动', options('strafe', ['固定', '左右移动']))}
      ${row('机器人护甲', options('armor', ['关闭', '开启']))}
      ${row('无限弹药', options('unlimited', ['关闭', '开启']))}
      <footer>${call('back', '返回')}${call('practice', '自由练习')}${call('challenge', '开始挑战', true)}</footer>`
    } else if (panel === 'agent') {
      title = agent.name
      sub = 'F2　/　JETT'
      body = `<div class="jettHead">${portrait()}<b>${agent.role}</b><div>${abilityIcon('drift')}<span>被动 · ${abilities.drift}　空中按住空格缓降</span></div></div>
      <div class="skillList">${skills.map(({ key, icon: ico, name, detail }) => `<div>${abilityIcon(ico)}<kbd>${key}</kbd><b>${name}</b><span>${detail}</span></div>`).join('')}</div>
      <p>靶场技能不限次数。${abilities.gust}就绪后，Q 和 E 可同时按或前后衔接。超时后可立即重新准备。</p>
      <footer>${call('loadout', '更换装备')}${call('back', '返回靶场', true)}</footer>`
    } else if (panel === 'loadout') {
      body = shopMarkup(loadout[0].id, loadout[1].id, settings.legacySkin, settings, player, imported)
    } else if (panel === 'gallery') {
      title = '原有外观'
      sub = 'COLLECTION'
      body = `<div id="gallery">
        <section class="art-view">
          <div class="art-stage"><canvas role="img"></canvas></div>
          <div class="art-caption">
            <div><span class="art-count"></span><strong class="art-name"></strong></div>
            <button class="art-angle" type="button" data-angle hidden>查看斜面</button>
            <button type="button" data-step="-1" aria-label="上一件">‹</button>
            <button type="button" data-step="1" aria-label="下一件">›</button>
          </div>
        </section>
        <div class="loadout">${devices
        .map(
          (d) =>
            `<button data-slot="${d.id}" aria-pressed="${d.id === s.slot}"><kbd>${d.id}</kbd><canvas data-preview="${d.id}" aria-hidden="true"></canvas><div><strong>${legacyName(d.id - 1)}</strong><small>${d.title}</small></div><b>${d.capacity ? d.capacity + ' 发' : '双持'}</b></button>`,
        )
        .join('')}</div>
        </div>
        <div class="art-options">
        ${row('持握方向', options('left', ['右手', '左手']))}
        ${row('机器人轮廓', options('outline', ['黄色', '红色', '紫色']))}
        </div>
        <footer>${call('equipment', '自定义模型')}${call('loadout', '返回装备选择', true)}</footer>`
    } else if (panel === 'equipment') {
      title = '自定义模型'
      sub = 'LOCAL MODELS'
      body = `${[
        ['map', '训练地图'],
        ['prop', '狂徒模型'],
        ['side', '标配模型'],
        ['melee', '近战模型'],
        ['bot', '机器人'],
      ]
        .map(
          ([role, label]) =>
            `<div class="asset" data-asset="${role}"><div><b>${label}</b><small>内置模型</small></div><button data-clear="${role}">还原</button><label>导入 GLB<input type="file" aria-label="导入${label}" accept=".glb" data-file="${role}"></label></div>`,
        )
        .join('')}
        <p id="assetMessage" role="status">选择含内嵌贴图的未压缩 GLB 2.0，仅本次有效。地图以米为单位，Y 轴向上，出生点 (0, 1.66, 12)，面向 −Z。外部地图只开放训练区。</p>
        <footer>${call('gallery', '原有外观')}${call('loadout', '返回装备选择', true)}</footer>`
    } else if (panel === 'settings') {
      title = '偏好设置'
      sub = 'O　/　PREFERENCES'
      body = `<div class="settings">
      <div>
      ${range('瞄准灵敏度', 'sensitivity', 0.01, 3, 0.001)}
      ${row('鼠标输入', options('rawMouse', ['标准', '原始']))}
      ${range('开镜灵敏度系数', 'adsScale', 0.1, 2, 0.001)}
      ${range('狙击镜灵敏度系数', 'scopeScale', 0.1, 2, 0.001)}
      ${row('开镜方式', options('toggleADS', ['按住', '切换']))}
      ${row('鼠标滚轮', options('wheelJump', ['切换装备', '下滚跳', '上滚跳']))}
      ${row('射击误差与后坐力', options('error', ['关闭', '开启']))}
      ${range('游戏音量', 'volume', 0, 100)}
      ${row('画面质量', options('quality', ['流畅', '均衡', '高清']))}
      </div><div>
      ${row('准星颜色', `<div class="swatches">${symbols.map((c, i) => `<button data-setting="reticle" data-value="${i}" aria-label="${['薄荷绿', '白色', '黄色', '粉色'][i]}" style="--c:${c}"></button>`).join('')}<div class="sample"><div class="reticle">${cross}</div></div></div>`)}
      ${range('准星线长', 'length', 0, 12)}
      ${range('准星粗细', 'width', 1, 5)}
      ${range('中心间距', 'gap', 0, 10)}
      ${row('中心点', options('dot', ['关闭', '开启']))}
      ${row('动态准星', options('dynamic', ['关闭', '开启']))}
      ${row('开镜准星', options('adsReticle', ['沿用主准星', '中心点']))}
      ${row('霰弹准星', options('scatterReticle', ['圆环', '沿用主准星']))}
      ${row('狙击镜中心点', options('scopeDot', ['关闭', '开启']))}
      ${row('射击误差图', options('graph', ['关闭', '开启']))}
      </div></div>
      <div class="helpkeys">${helpers.map(([k, name]) => keyhelp(k, name)).join('')}</div>
      <footer>${call('defaults', '恢复默认')}${call('loadout', '装备选择')}${call('back', '完成', true)}</footer>`
    } else if (panel === 'calibration') {
      title = '鼠标校准'
      sub = 'K　/　CALIBRATION'
      body = `<div class="stats">
      <div><b id="measured"></b>实测水平转角</div>
      <div><b>${settings.sensitivity.toFixed(3)}</b>当前灵敏度</div></div>
      <p>在相同的鼠标移动距离下，你希望视角转过多少度？例如，在客户端中这段距离刚好转过半圈，就填 180。</p>
      <div class="setting"><label for="targetAngle">目标转角（度）</label><input id="targetAngle" type="number" inputmode="decimal" min="0.1" max="720" step="any" placeholder="例如 180"></div>
      <div class="setting">建议灵敏度<strong id="proposed" aria-live="polite"></strong></div>
      <p>测量时若鼠标碰到了屏幕边缘，建议取消后重新测量。校准只调整普通灵敏度，开镜系数保持不变。</p>
      <footer>${call('back', '取消')}<button class="action primary" id="applyAngle" data-action="applyAngle" disabled>应用并返回</button></footer>`
    } else if (panel === 'map') {
      title = '靶场地图'
      sub = 'M　/　OVERVIEW'
      body = '<canvas id="mapView" aria-label="俯视地图"></canvas>'
    } else {
      const score = report || s
      const mode = modeInfo(score.mode)
      title = report ? '上次挑战' : '训练暂停'
      sub = report ? 'LAST SESSION' : 'PAUSED'
      body = `<div class="summary">${icon(mode.icon)} ${mode.title} · ${formatTime(score.elapsed)}<span>${score.hits} / ${score.shots} 命中</span></div>
        ${stats(score)}${report && record !== null ? `<p class="record">${icon('trophy')}${newRecord ? '新纪录' : '历史最佳'}　${record}</p>` : ''}
        <footer class="menu">${call('resume', '继续训练', true)}${call('retry', '重新开始')}${call('mode', '靶场设置')}${call('agent', agent.name + '技能')}${call('loadout', '装备选择')}${call('map', '靶场地图')}${call('settings', '偏好设置')}${call('full', '切换全屏')}${call('finish', '结束训练')}</footer>`
    }
    $('dialog').dataset.menu = panel
    $('dialog').innerHTML = panel === 'loadout' ? body :
      `<header><div><small>${sub}</small><h2 id="dialogTitle">${title}</h2></div>${btn('back', 'close', '关闭')}</header>${body}`
    $('dialog').scrollTop = 0
    sync()
    const focus = panel === 'mouse' ? $('dialog').querySelector('.primary') : $('back')
    focus.focus({ preventScroll: true })
  }
  function toast(message) {
    clearTimeout(msgId)
    setText($('toast'), message)
    $('toast').classList.add('visible')
    msgId = setTimeout(() => {
      $('toast').classList.remove('visible')
    }, 2200)
  }
  function pulse(el, style) {
    el.className = style
    el.getAnimations?.().forEach((animation) => {
      animation.currentTime = 0
    })
  }
  function hitLabel(text) {
    clearTimeout(hitId)
    setText($('hitname'), text)
    if (text) hitId = setTimeout(() => {
      $('hitname').textContent = ''
    }, 320)
  }
  function feedback(result, combo) {
    const label = result.back ? '背击 ' : result.penetrated ? '穿透 ' : ''
    hitLabel(label ? label + result.damage : '')
    if (!result.down) {
      pulse($('marker'), result.head ? 'hit high' : 'hit')
      return
    }
    // Keep the next target visible even during a fast streak. Confirmation
    // comes from the target itself and a brief accent on the existing score.
    $('marker').className = ''
    const kind = result.head ? 'high' : 'scored'
    pulse($('countWin'), kind)
    setText($('streak'), combo > 1 ? '×' + combo : '')
    pulse($('streak'), kind)
  }
  function ring(r) {
    feedback({ hit: true }, 0)
    hitLabel(r.points + ' 环')
  }
  function showSlot(slot) {
    clearTimeout(slotTimer)
    for (const el of $('slots').children) el.classList.toggle('on', +el.dataset.index === slot)
    $('slots').classList.add('visible')
    slotTimer = setTimeout(() => $('slots').classList.remove('visible'), 1600)
  }
  const icons = [...document.querySelectorAll('.belt button')]
  const bladeCount = $('bladeCount')
  const windClock = $('windClock')
  function updateWind(state) {
    const left = state?.tailwind || 0
    const ready = left > 0 && dashReady(state)
    icons[2].classList.toggle('gathering', left > dashWindow)
    icons[2].classList.toggle('primed', ready)
    if (left) {
      const portion = ready ? left / dashWindow : 1 - (left - dashWindow) / castTimes.prime
      icons[2].style.setProperty('--wind-arc', (portion * 360).toFixed(2) + 'deg')
    }
    setText(windClock, ready ? (Math.ceil(left * 10 - 1e-8) / 10).toFixed(1) : '')
  }
  function live(state, prompt, motion, score) {
    setText($('prompt'), prompt)
    if (settings.graph) {
      setText($('moveState'), motion.stability)
      setText($('moveSpeed'), motion.velocity.toFixed(2) + ' m/s')
    }
    for (let i = 0; i < icons.length; i++) icons[i].classList.toggle('active', active(state, i))
    updateWind(state)
    setText(bladeCount, state.blades || '')
    setText($('countWin'), score.kills)
    setText(
      $('countLoss'),
      score.mode === 'reflex'
        ? Math.max(0, score.round - 1 + Number(!!score.delay || score.finished) - score.kills)
        : score.shots - score.hits,
    )
    if (!app.classList.contains('stats-open')) return
    setText($('kills'), score.kills)
    setText($('rate'), percent(score.hits, score.shots) + '%')
    setText($('headRate'), percent(score.heads, score.kills) + '%')
    setText($('bestCombo'), score.bestCombo)
    setText($('clock'), formatTime(score.elapsed))
  }
  function update(s, state, motion) {
    setText($('energy'), player.hp)
    setText($('shieldValue'), player.shield || '')
    $('shield').classList.toggle('equipped', player.shield > 0)
    $('energy').classList.toggle('critical', player.hp <= 30)
    const storm = (state?.armed || motion?.volleyCount > 0) && app.dataset.phase !== 'lobby'
    const challenge = practice(s.mode) ? settings.challenge : s.mode
    setText(
      $('modeName'),
      challenge === 'reflex'
        ? difficulty[practice(s.mode) ? settings.level : s.level]
        : { century: '100 靶', fifty: '50 靶', time: '60 秒', drill: '追踪' }[challenge],
    )
    setText($('caption'), limits[s.mode] ? formatTime(second(s)) : storm ? abilities.storm : loadoutName(s.slot - 1))
    setText($('ammo'), storm ? state.blades : s.slot === 3 ? '◇' : s.ammo)
    setText($('reserve'), storm ? '刃' : s.slot === 3 ? '双刃' : s.reserve[s.slot - 1])
    $('ammo').classList.toggle('low', !storm && s.ammo <= Math.floor(s.capacity / 5) && s.slot !== 3)
    $('refill').hidden = !s.reload
    if (s.reload) {
      const progress = 1 - s.reload / s.reloadDuration
      $('refill').querySelector('i').style.transform = 'scaleX(' + progress + ')'
    }
    if (app.dataset.phase === 'lobby') {
      setText($('countWin'), 0)
      setText($('countLoss'), 0)
      setText($('prompt'), '')
      for (const button of icons) button.classList.remove('active')
      updateWind(null)
      setText(bladeCount, '')
    }
  }
  const impact = $('impact')
  function damage(fx) {
    if (!fx && impact.hidden) return
    impact.hidden = !fx
    $('hud').style.opacity = fx ? fx.hud : ''
    $('vital').style.setProperty('--hurt', fx?.flash ?? 0)
    $('healthLoss').style.transform = 'scaleX(' + (fx?.loss ?? 0) / 100 + ')'
    if (!fx) return
    $('wound').style.opacity = fx.flash
    $('blackout').style.opacity = fx.fade
    const message = $('respawning')
    message.hidden = !fx.dead
    if (fx.dead) {
      setText($('deathCause'), fx.voided ? '坠入虚空' : '高处坠落')
      message.style.opacity = fx.message
      message.style.setProperty('--progress', fx.progress)
    }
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
    loadoutName,
    toast,
    feedback,
    damage,
    update,
    sync,
    showSlot,
    live,
    sights: createSights(settings),
    ring,
    sample,
    clearSamples,
  }
}
