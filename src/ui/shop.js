import { byId, weapons } from '../gameplay/arsenal.js'
import { icon } from './icons.js'
import { silhouette } from './silhouettes.js'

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
// The grid and detail panel reuse the same rendered profile. The adjacent
// caption already provides the accessible name for the control.
const profile = (id) => `<span class="shop-art" data-art="${id}" aria-hidden="true"></span>`

function card({ id, name, price }, equipped) {
  return `<button class="shop-card" data-weapon="${id}" aria-pressed="${equipped}">
    ${profile(id)}
    <span class="shop-caption"><b>${name}</b>
      ${equipped ? `<small class="shop-owned">${icon('check')}<strong>已装备</strong></small>` : ''}
      <span aria-label="${price} 信用点">${credits(price)}</span>
    </span>
  </button>`
}

function weaponGroup(category, selected) {
  const list = weapons.filter((w) => w.category === category)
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

export function shopMarkup(primaryId = 'vandal', secondaryId = 'classic', legacySkin = false, settings = {}) {
  const selected = [primaryId, secondaryId]
  return `<div id="catalog" class="shop">
    <div class="shop-bar">
      ${icon('logo')}
      <h2 id="dialogTitle">装备选择</h2>
      <span class="shop-info">靶场　/　无限信用点</span>
      <button data-action="equipment">${icon('settings')}自定义模型</button>
      <button id="back" data-action="resume" aria-label="关闭装备选择"><kbd>B</kbd>关闭${icon('close')}</button>
    </div>
    <div class="shop-main">
      <div class="shop-grid">
        ${columns.map((column) => `<div class="shop-column">${column.map((c) => weaponGroup(c, selected)).join('')}</div>`).join('')}
      </div>
      <aside class="shop-detail" aria-live="polite" aria-atomic="true"></aside>
    </div>
    <div class="shop-tools">
      <button class="shop-melee" data-slot="3">${silhouette('knife')}<span>近战武器</span></button>
      ${option('持握方向', 'left', ['右手', '左手'], settings)}
      ${option('机器人轮廓', 'outline', ['黄色', '红色', '紫色'], settings)}
      <button class="shop-skin" data-action="skin" aria-pressed="${legacySkin}">
        <span>狂徒 / 标配</span><b>${legacySkin ? '原有外观' : '基础外观'}</b>${icon('reload')}
      </button>
    </div>
  </div>`
}

function altMode(w) {
  switch (w.id) {
    case 'classic':
      return '三发齐射'
    case 'bucky':
      return '空爆弹'
    case 'odin':
      return `${w.zoom}× 开镜 · 最高射速`
    case 'operator':
      return '2.5× / 5× 开镜 · Z 切换'
    case 'stinger':
      return `${w.zoom}× 开镜 · 四连发`
    case 'bulldog':
      return `${w.zoom}× 开镜 · 三连发`
    default: {
      if (w.zoom <= 1) return ''
      const rate = w.adsRate === w.rate ? '' : ` · ${w.adsRate} 发/秒`
      return `${w.zoom}× 开镜${rate}`
    }
  }
}

function damageTable({ damage, pellets }) {
  const ranges = damage.map(([start], i) => {
    if (damage.length === 1) return '<th scope="col">全距离</th>'
    const end = damage[i + 1]?.[0]
    return `<th scope="col">${end ? `${start}–${end}` : start + '+'} m</th>`
  })
  return `<div class="shop-damage">
    <div class="shop-subtitle">伤害${pellets > 1 ? `<small>每颗弹丸 · 共 ${pellets} 颗</small>` : ''}</div>
    <table>
      <thead><tr><th scope="col">距离</th>${ranges.join('')}</tr></thead>
      <tbody>${['头部', '身体', '腿部'].map((label, i) => `<tr><th scope="row">${label}</th>${damage.map((row) => `<td>${row[i + 1]}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
  </div>`
}

function details(w) {
  const alt = altMode(w) || '无辅助模式'
  const stats = [
    ['射速', w.id === 'odin' ? `${w.rate}–${w.adsRate}` : w.rate, '发/秒'],
    ['跑速', w.speed, '米/秒'],
    ['装备时间', w.equip, '秒'],
    w.partialRefill
      ? ['换弹 · 1 发 / 2 发', `${w.partialRefill} / ${w.refill}`, '秒']
      : ['换弹时间', w.refill, '秒'],
    w.zoom > 1 ? ['首发 · 腰射 / 开镜', `${w.spread} / ${w.adsSpread}`, '°'] : ['首发偏移', w.spread, '°'],
    ['弹匣 / 备弹', `${w.capacity} / ${w.reserve}`, '发'],
  ]
  return `<div class="shop-overview">
      <div class="shop-title"><b>${w.name}</b><span>${w.id.toUpperCase()}</span><small>${categories[w.category]}</small></div>
      <div class="shop-preview">${profile(w.id)}</div>
      <div class="shop-type"><span>${w.auto ? '全自动' : '单发'}</span><span>穿透力 · ${penetration[w.penetration]}</span></div>
    </div>
    <dl class="shop-specs">${stats.map(([label, value, unit]) => `<div><dt>${label}</dt><dd>${value}<small>${unit}</small></dd></div>`).join('')}</dl>
    ${damageTable(w)}
    <div class="shop-alt"><span>右键</span><b>${alt}</b></div>`
}

// Columns have different row counts. Use actual button centers so arrow
// keys still follow the visual order after the grid wraps on narrow screens.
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
