import { byId } from '../gameplay/arsenal.js'
import { presentationIds } from '../assets/first-person/catalog.js'
import { skills } from '../gameplay/controller.js'
import { armorTypes, buyArmor, vitals } from '../gameplay/vitals.js'
import { icon } from './icons.js'
import { abilityIcon, profile } from './rangeArt.js'
import { abilities, agent, skins } from '../gameplay/catalogData.js'

const displayItems = presentationIds.map((id) => byId[id])
const columns = [['sidearm'], ['smg', 'shotgun'], ['rifle'], ['sniper', 'heavy']]
const penetration = { low: '低', medium: '中', high: '高' }
const credits = (price) => (price ? price.toLocaleString('en-US') : '免费')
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
  const list = displayItems.filter((w) => w.category === category)
  // One column contains both 步枪 and 突击步枪. Keep the exact type in each detail panel.
  const label = category === 'rifle' ? '步枪' : list[0].categoryText
  return `<section class="shop-group" data-category="${category}" style="--count:${list.length}" aria-label="${label}">
    <div class="shop-label">${label}</div>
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

function finishPreview(imported) {
  const visible = [
    ['vandal', 'prop', 'grove', 1],
    ['classic', 'side', 'prism', 2],
    ['knife', 'melee', 'tide', 3],
  ].filter(([, role]) => !imported[role])
  if (!visible.length) return ''
  return `<div class="shop-finishes">${visible.map(([id, , sheet, slot]) =>
    `<button data-action="gallery" data-look="${slot}" title="查看${skins[id]}">
      <canvas aria-hidden="true" data-finish="${sheet}"></canvas>
      <b>${skins[id]}</b>
    </button>`,
  ).join('')}</div>`
}

function player(primary, secondary, legacySkin, settings, life, imported) {
  return `<aside class="shop-player" aria-label="玩家信息">
    <div class="shop-identity">
      <div class="shop-avatar" aria-hidden="true"></div>
      <b>${agent.name}</b>
      <div class="shop-equipped"><i aria-label="护甲 ${life.shield}"><b>${life.shield || ''}</b></i>${profile(secondary)}${profile(primary)}</div>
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
      <button data-action="skin" aria-pressed="${legacySkin}">${byId.vandal.name} / ${byId.classic.name}　${legacySkin ? '原有外观' : '基础外观'}</button>
      <button data-action="equipment">自定义模型</button>
    </div>
    ${legacySkin ? finishPreview(imported) : ''}
  </aside>`
}

function armorStatus(id, life) {
  if (life.armor !== id) return '左键购买'
  const { capacity, reserve } = armorTypes[id]
  return life.shield === capacity && life.pool === reserve ? '已装备' : '补满护甲'
}

function armorCaption(id, life) {
  const { name, price } = armorTypes[id]
  const label = life.armor === id ? `<span>${armorStatus(id, life)}</span>` : priceTag(price)
  return label + '<b>' + name + '</b>'
}

function armorTile(id, life) {
  return `<button class="shop-tile" data-symbol="${id}" data-armor="${id}" aria-pressed="${life.armor === id}"${life.hp ? '' : ' disabled'}>
    <i class="shop-symbol" aria-hidden="true"></i>
    <span class="shop-caption">${armorCaption(id, life)}</span>
  </button>`
}

function armorDetails(id, life) {
  const { name, capacity, absorption, reserve, price } = armorTypes[id]
  return `<div class="shop-overview">
    <div class="shop-title"><b>${name}</b> | ${armorTypes[id].categoryText}</div>
    <div class="shop-type"><span>${armorStatus(id, life)}</span>${credits(price)} 信用点</div>
  </div>
  <div class="shop-protection">
    <dl class="shop-specs">
      ${statCell(['护甲值', capacity, '点', capacity / 50])}
      ${statCell(['伤害吸收', absorption * 100, '%', absorption])}
    </dl>
    ${reserve ? `<p>受损后自动恢复，储备共 ${reserve} 点。</p>` : ''}
    <p>高处坠落直接扣除生命值。</p>
  </div>`
}

const skillInfo = {
  drift: { key: '空格', detail: '下落时按住空格缓降，保持到着地可免除坠落伤害。' },
  ...Object.fromEntries(skills.map((skill) => [skill.icon, skill])),
}

function skillDetails(id) {
  const { key, detail } = skillInfo[id]
  return `<div class="shop-overview">
    <div class="shop-title"><b>${abilities[id]}</b> | ${id === 'drift' ? '被动技能' : '技能'}</div>
    <div class="shop-type"><span>${agent.name}</span>${agent.role}</div>
  </div>
  <div class="shop-skill">
    <div>${abilityIcon(id)}</div>
    <p><kbd>${key}</kbd>${id === 'drift' ? '空中长按' : '不限次数'}</p>
    <p>${detail}</p>
  </div>`
}

// Previewing a full skill never purchases or activates it.
function skillTile(id, dots = 0) {
  const name = abilities[id]
  return `<div class="shop-tile owned" data-symbol="${id}" tabindex="0" role="group" aria-label="${name}">
    ${abilityIcon(id)}
    ${dots ? `<span class="charges" aria-hidden="true">${'<i></i>'.repeat(dots)}</span>` : ''}
    <span class="shop-caption"><span>已满</span><b>${name}</b></span>
  </div>`
}

export function shopMarkup(primaryId = 'vandal', secondaryId = 'classic', legacySkin = false, settings = {}, life = vitals(), imported = {}) {
  const selected = [primaryId, secondaryId]
  return `<div id="catalog" class="shop">
    <button id="back" data-action="resume" aria-label="关闭装备选择" title="关闭 (B)">${icon('close')}</button>
    ${player(primaryId, secondaryId, legacySkin, settings, life, imported)}
    <div class="shop-main">
      <div class="shop-grid">
        ${columns.map((column) => `<div class="shop-column">${column.map((c) => weaponGroup(c, selected)).join('')}</div>`).join('')}
        <section class="shop-group shop-defense" aria-label="购买护甲" style="--count:3">
          <div class="shop-label">${armorTypes.light.categoryText}</div>
          ${Object.keys(armorTypes).map((id) => armorTile(id, life)).join('')}
        </section>
      </div>
      <section class="shop-abilities" aria-label="技能展示">
        <div class="shop-label">技能</div>
        ${skillTile('drift')}
        ${skillTile('cloud', 2)}
        ${skillTile('lift', 1)}
        ${skillTile('gust', 1)}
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
      <div class="shop-title" title="${w.id.toUpperCase()}"><b>${w.name}</b> | ${w.categoryText}</div>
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

const items = '[data-weapon], [data-armor], .shop-abilities [data-symbol]'

export function mountShop(catalog, activeSlot, missing, life = vitals()) {
  const buttons = Array.from(catalog.querySelectorAll(items))
  const detail = catalog.querySelector('.shop-detail')
  let current
  function show(button, refresh = false) {
    if (!refresh && button === current) return
    current?.classList.remove('viewing')
    current = button
    button.classList.add('viewing')
    const { weapon, armor, symbol } = button.dataset
    if (weapon) detail.innerHTML = details(byId[weapon])
    else if (armor) detail.innerHTML = armorDetails(armor, life)
    else detail.innerHTML = skillDetails(symbol)
  }
  // Replacing the dialog on purchase would re-trigger pointerenter under a
  // stationary mouse, stealing the preview from the focused keyboard item.
  function purchase(button) {
    if (buyArmor(life, button.dataset.armor)) {
      const badge = catalog.querySelector('.shop-equipped i')
      badge.setAttribute('aria-label', '护甲 ' + life.shield)
      badge.firstElementChild.textContent = life.shield
      for (const item of buttons) {
        const id = item.dataset.armor
        if (!id) continue
        item.setAttribute('aria-pressed', String(id === life.armor))
        item.querySelector('.shop-caption').innerHTML = armorCaption(id, life)
      }
    }
    show(button, true)
  }
  for (const button of buttons) {
    if (button.dataset.weapon && button.getAttribute('aria-pressed') === 'true' && missing?.(byId[button.dataset.weapon].slot)) {
      button.setAttribute('aria-pressed', 'false')
      button.querySelector('.shop-owned').textContent = '取回'
      const held = catalog.querySelector(`.shop-equipped [data-art="${button.dataset.weapon}"]`)
      if (held) held.hidden = true
    }
    button.addEventListener('pointerenter', () => show(button))
    button.addEventListener('focus', () => show(button))
    if (button.dataset.armor) button.addEventListener('click', () => purchase(button))
  }
  const initial = buttons.find(
    (b) =>
      b.dataset.weapon && b.getAttribute('aria-pressed') === 'true' && byId[b.dataset.weapon].slot === (activeSlot === 2 ? 2 : 1),
  )
  show(initial || buttons[0])
  catalog.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const from = event.target.closest(items)
    const next = from ? neighbour(from, buttons, event.key) : current
    next?.focus()
  })
}
