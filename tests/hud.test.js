import test from 'node:test'
import assert from 'node:assert/strict'
import { weapons } from '../src/gameplay/arsenal.js'
import { createHUD } from '../src/ui/hud.js'
import { skillState, skills } from '../src/gameplay/controller.js'
import { defaults, session } from '../src/gameplay/training.js'

// Only register elements declared by the HUD, so accidental writes to a removed
// overlay still fail here as they would in a browser.
function fixture(t) {
  function element() {
    const classes = new Set()
    return {
      children: [],
      textContent: '',
      dataset: {},
      style: { setProperty() {} },
      setAttribute() {},
      focus() {},
      classList: {
        toggle: (name, enabled) => (enabled ? classes.add(name) : classes.delete(name)),
        remove: (name) => classes.delete(name),
        contains: (name) => classes.has(name),
      },
    }
  }
  const nodes = { app: element(), back: element() }
  const buttons = []
  nodes.app.insertAdjacentHTML = (_, html) => {
    nodes.app.innerHTML = html
    for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) nodes[id] = element()
    for (const [, index] of html.matchAll(/ data-ability="(\d+)"/g)) buttons[index] = element()
  }
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  globalThis.document = {
    getElementById: (id) => nodes[id],
    querySelectorAll: (selector) => (selector === '.belt button' ? buttons : []),
    addEventListener() {},
  }
  return { hud: createHUD(defaults), nodes, buttons, score: session('free') }
}

test('skill feedback uses icons and the blade count without a central hint or cooldown bars', (t) => {
  const { hud, nodes, buttons, score } = fixture(t)
  assert.equal(buttons.length, 4)
  assert.equal(nodes.windHint, undefined)
  const belt = nodes.app.innerHTML.match(/<div class="belt">([\s\S]+?)<\/div>/)[1]
  assert.doesNotMatch(belt, /<i>|progress|timer/)
  for (const { key } of skills) assert.ok(belt.includes(`<small>${key}</small>`))

  nodes.app.dataset.phase = 'playing'
  const state = skillState()
  function frame(values) {
    Object.assign(state, values)
    hud.live(state, '', 0, { summon: 0.5 }, score)
    hud.update(score, state)
    assert.equal(nodes.prompt.textContent, '')
    assert.equal(nodes.toast.textContent, '')
    return buttons.map((button) => button.classList.contains('active'))
  }
  assert.deepEqual(frame({ guiding: true }), [true, false, false, false])
  assert.deepEqual(frame({ guiding: false, dash: 0.1, lift: 0.2 }), [false, true, true, false])
  frame({ dash: 0, lift: 0, drift: true })
  for (const blades of [5, 4, 5, 2]) {
    frame({ armed: true, blades })
    assert.equal(String(nodes.bladeCount.textContent), String(blades))
    assert.equal(String(nodes.ammo.textContent), String(blades))
  }
  frame({ armed: false, blades: 0 })
  assert.equal(nodes.bladeCount.textContent, '')
  frame({ armed: true, blades: 5 })
  nodes.app.dataset.phase = 'lobby'
  hud.update(score, state)
  assert.ok(buttons.every((button) => !button.classList.contains('active')))
  assert.equal(nodes.bladeCount.textContent, '')
})

test('F2 explains unlimited skills and the combined input without a cooldown switch', (t) => {
  const { hud, nodes, score } = fixture(t)
  hud.screen('paused', 'agent', score)
  const panel = nodes.dialog.innerHTML
  for (const { name, key } of skills) assert.ok(panel.includes(`<kbd>${key}</kbd><b>${name}</b>`))
  assert.match(panel, /不限次数/)
  assert.match(panel, /Q 和 E/)
  assert.doesNotMatch(panel, /data-setting|自动补充|充能|冷却|倒计时/)
})

test('E shows remaining seconds only after preparation, and clears on dash, expiry or reset', (t) => {
  const { hud, nodes, buttons, score } = fixture(t)
  const state = skillState()
  const frame = (seconds) => {
    state.tailwind = seconds
    hud.live(state, '', 0, {}, score)
    return [nodes.windClock.textContent, ...['gathering', 'primed'].map((k) => buttons[2].classList.contains(k))]
  }
  nodes.app.dataset.phase = 'playing'
  assert.deepEqual(frame(8.5), ['', true, false])
  assert.deepEqual(frame(7.501), ['', true, false])
  assert.deepEqual(frame(7.5), ['7.5', false, true])
  assert.deepEqual(frame(7.49), ['7.5', false, true])
  assert.deepEqual(frame(0.001), ['0.1', false, true])
  assert.deepEqual(frame(0), ['', false, false])
  frame(4)
  state.dash = 0.2
  assert.deepEqual(frame(0), ['', false, false])
  frame(2)
  nodes.app.dataset.phase = 'lobby'
  hud.update(score, state)
  assert.equal(nodes.windClock.textContent, '')
  assert.ok(!buttons[2].classList.contains('primed'))
})

test('the HUD, agent panel and shop share the four active icons and passive label', (t) => {
  const { hud, nodes, score } = fixture(t)
  const icons = (html) => [...html.matchAll(/class="ability-mark" data-icon="(\w+)"/g)].map((m) => m[1])
  const keys = ['cloud', 'lift', 'gust', 'storm']
  assert.deepEqual(icons(nodes.app.innerHTML), keys)
  hud.screen('paused', 'agent', score)
  assert.deepEqual(icons(nodes.dialog.innerHTML), ['drift', ...keys])
  assert.match(nodes.dialog.innerHTML, /被动 · 飘移/)
  hud.screen('paused', 'loadout', score)
  assert.deepEqual(icons(nodes.dialog.innerHTML), ['drift', ...keys.slice(0, 3)])
  assert.match(nodes.dialog.innerHTML, /class="shop-label">佩枪</)
  assert.match(nodes.dialog.innerHTML, /class="shop-label">重武器</)
})

test('every loadout change shares the shop profile without overwriting the slot caption', (t) => {
  const { hud, score } = fixture(t)
  const slots = [1, 2, 3].map(() => ({ image: { dataset: {} }, label: {} }))
  const find = document.querySelectorAll
  document.querySelectorAll = (selector) => {
    const match = selector.match(/^\[data-index="(\d)"\] > (span|i)$/)
    if (!match) return find(selector)
    const slot = slots[Number(match[1]) - 1]
    return [match[2] === 'i' ? slot.image : slot.label]
  }
  hud.screen('paused', 'loadout', score)
  for (const item of weapons) {
    score.loadout[item.slot - 1] = item
    hud.sync()
    const { image, label } = slots[item.slot - 1]
    assert.ok(image.innerHTML.includes('data-art="' + item.id + '"'))
    assert.equal(label.textContent, item.name)
  }
  assert.match(slots[2].image.innerHTML, /<svg /)
})
