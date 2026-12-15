import { byId, weapons } from '../gameplay/arsenal.js'
import { skills } from '../gameplay/controller.js'
import { icon } from './icons.js'

const columns = [['sidearm'], ['smg', 'shotgun'], ['rifle'], ['sniper', 'heavy']]
const categories = {
  sidearm: '副武器',
  smg: '冲锋枪',
  shotgun: '霰弹枪',
  rifle: '步枪',
  sniper: '狙击枪',
  heavy: '机枪',
}
const penetration = { low: '低', medium: '中', high: '高' }
const credits = (price) => (price ? price.toLocaleString('en-US') : '免费')
const profile = (id) => `<span class="shop-art" data-art="${id}" aria-hidden="true"></span>`
const priceTag = (price) =>
  `<span class="shop-price" aria-label="${price} 信用点">${price ? '<i class="credit"></i>' : ''}${credits(price)}</span>`

function card({ id, name, price }, equipped) {
  return `<button class="shop-card" data-weapon="${id}" aria-pressed="${equipped}">
    ${profile(id)}
    <span class="shop-caption">
      ${equipped ? '<span class="shop-owned">已装备</span>' : ''}
      ${priceTag(price)}
      <b>${name}</b>
    </span>
    <span class="shop-hint" aria-hidden="true">左键 ${icon('mouse')} 装备</span>
  </button>`
}

function weaponGroup(category, selected) {
  // This is a presentation order only. Preserve the inventory and saved slot indices.
  const list =
    category === 'rifle'
      ? ['bulldog', 'guardian', 'warden', 'phantom', 'vandal'].map((id) => byId[id])
      : weapons.filter((w) => w.category === category)
  return `<section class="shop-group" data-category="${category}" style="--count:${list.length}" aria-label="${categories[category]}">
    <div class="shop-label">${categories[category]}</div>
    ${list.map((w) => card(w, selected.includes(w.id))).join('')}
  </section>`
}

function option(title, key, choices, settings) {
  return `<div class="shop-option" role="group" aria-label="${title}"><span>${title}</span>${choices
    .map(
      (name, i) =>
        `<button data-setting="${key}" data-value="${i}" aria-pressed="${(settings[key] ?? 0) === i}">${name}</button>`,
    )
    .join('')}</div>`
}

function player(primary, secondary, legacySkin, settings) {
  return `<aside class="shop-player" aria-label="玩家信息">
    <div class="shop-identity">
      <div class="shop-avatar" aria-hidden="true"></div>
      <b>捷风</b>
      <div class="shop-equipped"><i></i>${profile(secondary)}${profile(primary)}</div>
    </div>
    <div class="shop-wallet">
      <h2 id="dialogTitle">靶场　/　装备选择</h2>
      <span>无限信用点</span><i class="credit"></i><b>∞</b>
    </div>
    <div class="shop-options">
      ${option('持握方向', 'left', ['右手', '左手'], settings)}
      ${option('机器人轮廓', 'outline', ['黄色', '红色', '紫色'], settings)}
    </div>
    <div class="shop-tools">
      <button data-slot="3">近战武器</button>
      <button data-action="skin" aria-pressed="${legacySkin}">狂徒 / 标配　${legacySkin ? '原有外观' : '基础外观'}</button>
      <button data-action="equipment">自定义模型</button>
    </div>
  </aside>`
}

// Prices on these read-only tiles belong to the reference UI. The range has
// unlimited skills and no player armour purchases. Never bind them to bot settings.
function displayTile(id, name, price, status = '', charges = 0) {
  return `<div class="shop-tile${status ? ' owned' : ''}" data-symbol="${id}">
    <i class="shop-symbol" aria-hidden="true"></i>
    ${charges ? `<span class="charges" aria-hidden="true">${'<i></i>'.repeat(charges)}</span>` : ''}
    <span class="shop-caption">${status ? `<span>${status}</span>` : priceTag(price)}<b>${name}</b></span>
  </div>`
}

export function shopMarkup(primaryId = 'vandal', secondaryId = 'classic', legacySkin = false, settings = {}) {
  const selected = [primaryId, secondaryId]
  return `<div id="catalog" class="shop">
    <button id="back" data-action="resume" aria-label="关闭装备选择" title="关闭 (B)">${icon('close')}</button>
    ${player(primaryId, secondaryId, legacySkin, settings)}
    <div class="shop-main">
      <div class="shop-grid">
        ${columns.map((column) => `<div class="shop-column">${column.map((c) => weaponGroup(c, selected)).join('')}</div>`).join('')}
        <section class="shop-group shop-defense" aria-label="护甲展示" style="--count:3">
          <div class="shop-label">护甲</div>
          ${displayTile('light', '轻型护甲', 400)}
          ${displayTile('regen', '再生护甲', 650)}
          ${displayTile('heavy', '重型护甲', 1000)}
        </section>
      </div>
      <section class="shop-abilities" aria-label="技能展示">
        <div class="shop-label">技能</div>
        ${displayTile('drift', '漂移', null, '已拥有')}
        ${displayTile('cloud', skills[0].name, 200, '', 2)}
        ${displayTile('lift', skills[1].name, 150, '', 1)}
        ${displayTile('gust', skills[2].name, null, '已满', 1)}
      </section>
    </div>
    <aside class="shop-detail" aria-live="polite" aria-atomic="true"></aside>
  </div>`
}

function altMode(w) {
  switch (w.id) {
    case 'classic':
      return '三发齐射'
    case 'bucky':
      return '空爆弹'
    case 'odin':
      return '开镜 · 最高射速'
    case 'operator':
      return '开镜 · Z 切换'
    case 'stinger':
      return '开镜 · 四连发'
    case 'bulldog':
      return '开镜 · 三连发'
    default:
      return w.zoom > 1 ? '开镜' : '无辅助模式'
  }
}

function damageTable({ damage, pellets }) {
  const ranges = damage.map(([start], i) => {
    if (damage.length === 1) return '<th scope="col">全距离</th>'
    const end = damage[i + 1]?.[0]
    return `<th scope="col">${end ? `${start}–${end}` : start + '+'} m</th>`
  })
  return `<div class="shop-damage" data-bands="${damage.length}">
    <table>
      <thead><tr><th scope="col">伤害${pellets > 1 ? `<small>每颗弹丸 · 共 ${pellets} 颗</small>` : ''}</th>${ranges.join('')}</tr></thead>
      <tbody>${['头部', '身体', '腿部'].map((label, i) => `<tr><th scope="row"><span>${label}</span></th>${damage.map((row) => `<td>${row[i + 1]}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <i class="shop-body" aria-hidden="true"></i>
  </div>`
}

function alternate(w) {
  const title = `<div>右键 <b>${altMode(w)}</b></div>`
  if (w.zoom <= 1) return `<div class="shop-alt">${title}</div>`
  const rows = [
    ['倍率', w.id === 'operator' ? '2.5× / 5×' : w.zoom + '×'],
    ['射速', `${Math.round((w.adsRate / w.rate) * 100)}% (${w.adsRate} 发/秒)`],
    ['跑速', `${Math.round(w.adsSpeedScale * 100)}% (${+(w.speed * w.adsSpeedScale).toFixed(3)} 米/秒)`],
  ]
  return `<div class="shop-alt">
    ${title}
    ${rows.map(([name, value]) => `<div>${name}<strong>${value}</strong></div>`).join('')}
    <div class="shop-notes">
      <span>首发偏移　${w.spread}° → ${w.adsSpread}°</span>
      <span>最大偏移　${w.maxSpread}° → ${w.adsMaxSpread}°</span>
    </div>
  </div>`
}

function statCell([label, value, unit, ratio]) {
  const bar = Math.round(100 * Math.max(0, Math.min(1, ratio)))
  return `<div style="--bar:${bar}%"><dt>${label}</dt><dd>${value}<small>${unit}</small></dd></div>`
}

function details(w) {
  // Meter lengths only affect the comparison bars. Labels use unscaled game data.
  const stats = [
    ['跑速', w.speed, '米/秒', w.speed / 10],
    ['装备时间', w.equip, '秒', 1 - w.equip / 2.4],
    w.partialRefill
      ? ['换弹 · 1 发 / 2 发', `${w.partialRefill} / ${w.refill}`, '秒', 1 - w.refill / 5.6]
      : ['换弹时间', w.refill, '秒', 1 - w.refill / 5.6],
    ['弹匣 / 备弹', w.capacity, `发 / ${w.reserve}`, w.capacity / (w.capacity + 15)],
    ['射速', w.id === 'odin' ? `${w.rate}–${w.adsRate}` : w.rate, '发/秒', w.rate / (w.rate + 3)],
    w.zoom > 1
      ? ['首发偏移', `<span>${w.spread} /<br>${w.adsSpread}</span>`, '腰射 /<br>开镜 °', 1 / (1 + w.spread)]
      : ['首发偏移', w.spread, '°', 1 / (1 + w.spread)],
  ]
  return `<div class="shop-overview">
      <div class="shop-title" title="${w.id.toUpperCase()}"><b>${w.name}</b> | ${categories[w.category]}</div>
      <div class="shop-type"><span>${w.slot === 1 ? '主武器' : '副武器'}</span>${profile(w.id)}${w.auto ? '全自动' : '单发'}<span>穿透力 · ${penetration[w.penetration]}</span></div>
    </div>
    <div class="shop-data">
      <dl class="shop-specs">${stats.map(statCell).join('')}</dl>
      ${damageTable(w)}
    </div>
    ${alternate(w)}`
}

// Columns have different row counts. Use actual button centers so arrow
// keys follow the visible row even when adjacent tiles have different heights.
function neighbour(current, buttons, key) {
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight'
  const direction = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1
  const center = (button) => {
    const { x, y, width, height } = button.getBoundingClientRect()
    return [x + width / 2, y + height / 2]
  }
  const [x, y] = center(current)
  let nearest,
    distance = Infinity
  for (const button of buttons) {
    const [bx, by] = center(button)
    const along = horizontal ? bx - x : by - y
    const across = horizontal ? by - y : bx - x
    if (direction * along <= 1 || Math.abs(across) > Math.abs(along)) continue
    const score = Math.abs(along) + 2 * Math.abs(across)
    if (score < distance) {
      distance = score
      nearest = button
    }
  }
  return nearest
}

export function mountShop(catalog, activeSlot, missing) {
  const buttons = Array.from(catalog.querySelectorAll('[data-weapon]'))
  const detail = catalog.querySelector('.shop-detail')
  let current
  function show(button) {
    if (button === current) return
    current?.classList.remove('viewing')
    current = button
    button.classList.add('viewing')
    detail.innerHTML = details(byId[button.dataset.weapon])
  }
  for (const button of buttons) {
    if (button.getAttribute('aria-pressed') === 'true' && missing?.(byId[button.dataset.weapon].slot)) {
      button.setAttribute('aria-pressed', 'false')
      button.querySelector('.shop-owned').textContent = '取回'
      const held = catalog.querySelector(`.shop-equipped [data-art="${button.dataset.weapon}"]`)
      if (held) held.hidden = true
    }
    button.addEventListener('pointerenter', () => show(button))
    button.addEventListener('focus', () => show(button))
  }
  const initial = buttons.find(
    (b) =>
      b.getAttribute('aria-pressed') === 'true' && byId[b.dataset.weapon].slot === (activeSlot === 2 ? 2 : 1),
  )
  show(initial || buttons[0])
  catalog.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const from = event.target.closest('[data-weapon]')
    const next = from ? neighbour(from, buttons, event.key) : current
    next?.focus()
  })
}
