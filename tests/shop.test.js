import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { byId, weapons } from '../src/gameplay/arsenal.js'
import { shopMarkup, mountShop } from '../src/ui/shop.js'
import { buyArmor, vitals } from '../src/gameplay/vitals.js'

test('the free range lists each current gun exactly once with art, credits and both equipped slots', () => {
  const html = shopMarkup('outlaw', 'bandit', true, { left: 1, outline: 2 })
  const cards = [
    ...html.matchAll(
      /<button class="shop-card" data-weapon="(\w+)" aria-pressed="(\w+)">([\s\S]*?)<\/button>/g,
    ),
  ]
  assert.deepEqual(cards.map(([, id]) => id).sort(), weapons.map((w) => w.id).sort())
  assert.deepEqual(
    cards
      .filter(([, , flag]) => flag === 'true')
      .map(([, id]) => id)
      .sort(),
    ['bandit', 'outlaw'],
  )
  for (const [, id, , body] of cards) {
    assert.ok(body.includes(byId[id].name))
    assert.ok(body.includes(byId[id].price ? byId[id].price.toLocaleString('en-US') : '免费'))
    assert.ok(body.includes(`class="shop-art" data-art="${id}"`))
  }
  assert.equal((html.match(/data-category=/g) || []).length, 6)
  assert.match(html, /data-setting="left" data-value="1" aria-pressed="true"/)
  assert.match(html, /data-setting="outline" data-value="2" aria-pressed="true"/)
  assert.match(html, /data-action="skin" aria-pressed="true"/)
  assert.match(html, /data-slot="3"/)
  assert.doesNotMatch(html, /undefined|NaN/)
})

test('only armour is purchasable in the two extra sections, with all four skills always full', () => {
  const inventory = weapons.map((w) => w.id)
  const html = shopMarkup()
  assert.deepEqual([...html.matchAll(/data-weapon="(\w+)"/g)].map((m) => m[1]), [
    'classic', 'shorty', 'frenzy', 'ghost', 'bandit', 'sheriff',
    'stinger', 'spectre', 'bucky', 'judge',
    'bulldog', 'guardian', 'warden', 'phantom', 'vandal',
    'marshal', 'outlaw', 'operator', 'ares', 'odin',
  ])
  assert.deepEqual(weapons.map((w) => w.id), inventory)
  for (const [section, ids] of [
    ['shop-defense', ['light', 'regen', 'heavy']],
    ['shop-abilities', ['drift', 'cloud', 'lift', 'gust']],
  ]) {
    const content = html.split(section)[1].split('</section>')[0]
    assert.deepEqual([...content.matchAll(/data-symbol="(\w+)"/g)].map((m) => m[1]), ids)
    if (section === 'shop-abilities') {
      assert.doesNotMatch(content, /<button|shop-price|data-(action|armor|weapon|setting|ability)=/)
      assert.equal(content.match(/已满/g).length, 4)
    } else {
      assert.deepEqual([...content.matchAll(/data-armor="(\w+)" aria-pressed="false"/g)].map((m) => m[1]), ids)
      assert.equal(content.match(/<button/g).length, 3)
    }
  }
  assert.match(html, /data-action="equipment"/)
  assert.match(html, /id="back" data-action="resume"/)
  assert.match(html, /无限信用点/)
})

test('equipped armour and the shield by the portrait are independent from target armour', () => {
  const player = vitals()
  for (const [id, points] of [['light', 25], ['heavy', 50], ['regen', 25]]) {
    buyArmor(player, id)
    const html = shopMarkup('vandal', 'classic', false, { armor: 1 }, player)
    assert.match(html, new RegExp('aria-label="护甲 ' + points + '"><b>' + points + '</b>'))
    assert.deepEqual([...html.matchAll(/data-armor="(\w+)" aria-pressed="true"/g)].map((m) => m[1]), [id])
    assert.equal(html.match(/已满/g).length, 4)
  }
})

test('all shop profiles are distinct transparent sprites bundled with the stylesheet', () => {
  const file = new URL('../src/ui/shop.css', import.meta.url)
  const css = readFileSync(file, 'utf8')
  const images = new Set()
  const rules = [...css.matchAll(/\.shop-art\[data-art='(\w+)'\]\s*\{\s*background-image:\s*url\('([^']+)'\)/g)]
  assert.deepEqual(rules.map(([, id]) => id).sort(), weapons.map(({ id }) => id).sort())
  for (const [, id, url] of rules) {
    assert.equal(url, `../art/shop/${id}.webp?inline`)
    const bytes = readFileSync(new URL(url, file))
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X', id)
    assert.ok(bytes[20] & 0x10, id + ' lacks an alpha channel')
    const width = bytes.readUIntLE(24, 3) + 1
    const height = bytes.readUIntLE(27, 3) + 1
    assert.ok(width > height && width >= (byId[id].slot === 1 ? 760 : 400), id)
    images.add(createHash('sha256').update(bytes).digest('hex'))
  }
  assert.equal(images.size, weapons.length)
})

test('hovering or focusing a card only updates stats, across every damage band and class', () => {
  const buttons = weapons.map(({ id }) => {
    const button = new EventTarget()
    button.dataset = { weapon: id }
    button['aria-pressed'] = String(['classic', 'vandal'].includes(id))
    button.getAttribute = (key) => button[key]
    button.setAttribute = (key, value) => {
      button[key] = value
    }
    button.tag = {}
    button.querySelector = (selector) => selector === '.shop-owned' && button.tag
    button.classList = {
      add: () => (button.viewing = true),
      remove: () => (button.viewing = false),
    }
    button.addEventListener('click', () => assert.fail('preview must not equip an item'))
    return button
  })
  const catalog = new EventTarget()
  const detail = {}
  const held = { hidden: false }
  catalog.querySelector = (selector) =>
    ({ '.shop-detail': detail, '.shop-equipped [data-art="vandal"]': held })[selector]
  catalog.querySelectorAll = (selector) => selector === '[data-weapon], [data-armor], .shop-abilities [data-symbol]' && buttons
  mountShop(catalog, 2, (slot) => slot === 1)
  const dropped = buttons.find((b) => b.dataset.weapon === 'vandal')
  assert.equal(dropped.tag.textContent, '取回')
  assert.equal(dropped.getAttribute('aria-pressed'), 'false')
  assert.equal(held.hidden, true)
  assert.ok(detail.innerHTML.includes('标配'))
  for (const [index, button] of buttons.entries()) {
    button.dispatchEvent(new Event(index % 2 ? 'focus' : 'pointerenter'))
    const w = byId[button.dataset.weapon]
    assert.equal(buttons.filter((b) => b.viewing).length, 1)
    assert.ok(button.viewing)
    assert.ok(detail.innerHTML.includes(w.name))
    assert.ok(detail.innerHTML.includes(`class="shop-art" data-art="${w.id}"`))
    const bars = [...detail.innerHTML.matchAll(/--bar:(\d+)%/g)]
    assert.equal(bars.length, 6)
    assert.ok(bars.every(([, percent]) => Number(percent) <= 100))
    assert.ok(detail.innerHTML.includes(`data-bands="${w.damage.length}"`))
    assert.equal(detail.innerHTML.includes('class="shop-notes"'), w.zoom > 1)
    assert.doesNotMatch(detail.innerHTML, /undefined|NaN/)
    const cues = {
      operator: 'Z 切换',
      stinger: '四连发',
      bulldog: '三连发',
      odin: '12–15.6',
      outlaw: '2.3 / 3.8',
      shorty: '共 15 颗',
    }
    if (cues[w.id]) assert.ok(detail.innerHTML.includes(cues[w.id]), w.id)
    const values = [...detail.innerHTML.matchAll(/<td>(\d+)<\/td>/g)].map(([, value]) => Number(value))
    assert.deepEqual(
      values,
      [1, 2, 3].flatMap((zone) => w.damage.map((row) => row[zone])),
    )
  }
})

test('arrows follow the closest row of an uneven grid and keep settings shortcuts intact', () => {
  let focused = null
  const catalog = new EventTarget()
  const detail = {}
  const buttons = [
    ['classic', 0, 0],
    ['bandit', 0, 100],
    ['stinger', 100, 20],
    ['spectre', 100, 180],
    ['vandal', 200, 70],
  ].map(([id, x, y]) => {
    const button = new EventTarget()
    button.dataset = { weapon: id }
    button.getAttribute = () => String(id === 'vandal' || id === 'classic')
    button.classList = { add() {}, remove() {} }
    button.getBoundingClientRect = () => ({ x, y, width: 98, height: 80 })
    button.focus = () => {
      focused = button
      button.dispatchEvent(new Event('focus'))
    }
    return button
  })
  catalog.querySelector = () => detail
  catalog.querySelectorAll = () => buttons
  catalog.closest = () => focused
  mountShop(catalog, 1)
  function press(key, extra = {}) {
    return !catalog.dispatchEvent(
      Object.assign(new Event('keydown', { cancelable: true }), { key, ...extra }),
    )
  }
  assert.equal(press('ArrowLeft'), true)
  assert.equal(focused.dataset.weapon, 'vandal')
  press('ArrowLeft')
  assert.equal(focused.dataset.weapon, 'stinger')
  press('ArrowDown')
  assert.equal(focused.dataset.weapon, 'spectre')
  press('ArrowLeft')
  assert.equal(focused.dataset.weapon, 'bandit')
  assert.equal(press('ArrowUp', { altKey: true }), false)
  assert.equal(press('Tab'), false)
  assert.equal(press('Enter'), false)
  assert.equal(focused.dataset.weapon, 'bandit')
})

test('purchasing with a stationary pointer keeps the new keyboard selection and armour preview', () => {
  const player = vitals()
  const catalog = new EventTarget()
  const detail = {}
  const badge = { firstElementChild: {}, setAttribute() {} }
  const buttons = [{ weapon: 'classic' }, { armor: 'light' }, { armor: 'regen' }, { armor: 'heavy' }].map((dataset) => {
    const caption = {}
    const button = new EventTarget()
    button.dataset = dataset
    button.classList = { add() {}, remove() {} }
    button.getAttribute = (key) => button[key]
    button.setAttribute = (key, value) => (button[key] = value)
    button.querySelector = () => caption
    return button
  })
  catalog.querySelectorAll = () => buttons
  catalog.querySelector = (selector) => selector === '.shop-detail' ? detail : badge
  mountShop(catalog, 2, null, player)
  buttons[1].dispatchEvent(new Event('pointerenter'))
  assert.equal(player.armor, '')
  for (const [index, name] of [[1, '轻型护甲'], [2, '再生护甲'], [3, '重型护甲']]) {
    const button = buttons[index]
    button.dispatchEvent(new Event('focus'))
    button.dispatchEvent(new Event('click'))
    assert.equal(player.armor, button.dataset.armor)
    assert.equal(badge.firstElementChild.textContent, player.shield)
    assert.equal(buttons.filter((b) => b['aria-pressed'] === 'true').length, 1)
    assert.equal(button['aria-pressed'], 'true')
    assert.ok(detail.innerHTML.includes(name) && detail.innerHTML.includes('已装备'))
  }
})

test('the three finish previews keep their gallery slots when an imported model hides a row', () => {
  const page = (imported) => shopMarkup('phantom', 'ghost', true, {}, vitals(), imported)
  assert.doesNotMatch(shopMarkup(), /data-finish=/)
  const html = page({})
  assert.deepEqual([...html.matchAll(/data-look="(\d)"/g)].map((m) => m[1]), ['1', '2', '3'])
  for (const name of ['盖亚的复仇 狂徒', '紫阙金琅 标配', '黑波之刃']) assert.ok(html.includes(name))
  const custom = page({ prop: 'primary.glb', melee: 'custom.glb' })
  assert.match(custom, /data-look="2"[^>]*>\s*<canvas [^>]*data-finish="prism"/)
  assert.doesNotMatch(custom, /data-look="[13]"/)
  assert.doesNotMatch(page({ prop: 'a', side: 'b', melee: 'c' }), /shop-finishes/)
  assert.match(html, /data-weapon="phantom" aria-pressed="true"/)
})

test('previewing full skills shows key bindings without changing equipment or armour', () => {
  const life = vitals()
  const catalog = new EventTarget()
  const detail = {}
  const items = ['drift', 'cloud', 'lift', 'gust'].map((symbol) => {
    const tile = new EventTarget()
    tile.dataset = { symbol }
    tile.classList = { add() {}, remove() {} }
    return tile
  })
  catalog.querySelector = () => detail
  catalog.querySelectorAll = () => items
  mountShop(catalog, 1, null, life)
  for (const [i, tile] of items.entries()) {
    tile.dispatchEvent(new Event(i % 2 ? 'pointerenter' : 'focus'))
    const name = ['飘移', '瞬云', '凌空', '逐风'][i]
    const key = ['空格', 'C', 'Q', 'E'][i]
    assert.ok(detail.innerHTML.includes('<b>' + name + '</b>'))
    assert.ok(detail.innerHTML.includes('<kbd>' + key + '</kbd>'))
    assert.ok(detail.innerHTML.includes('data-icon="' + tile.dataset.symbol + '"'))
    tile.dispatchEvent(new Event('click'))
    assert.deepEqual(life, vitals())
  }
})
