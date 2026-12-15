import test from 'node:test'
import assert from 'node:assert/strict'
import { renderSkillCue } from '../src/sound.js'

const ids = [
  'classic', 'shorty', 'frenzy', 'ghost', 'bandit', 'sheriff',
  'stinger', 'spectre', 'bucky', 'judge',
  'bulldog', 'guardian', 'phantom', 'vandal', 'warden',
  'marshal', 'outlaw', 'operator', 'ares', 'odin',
]
const render = (weaponId, options) => renderSkillCue('pulse', { weaponId, ...options }).samples

test('each basic finish has a distinct pulse with headroom for target feedback', () => {
  const signatures = new Set()
  for (const weaponId of ids) {
    const samples = render(weaponId)
    assert.ok(samples.every((x) => Math.abs(x) < 0.781), weaponId)
    assert.ok(samples.subarray(0, 160).some((x) => Math.abs(x) > 0.14), weaponId)
    assert.ok(Math.abs(samples.at(-1)) < 0.001, weaponId)
    signatures.add(samples.slice(0, 100).join())
  }
  assert.equal(signatures.size, ids.length)
  assert.notDeepEqual(render('classic', { burst: true }), render('classic'))
  assert.deepEqual(render('classic', { burst: true }), renderSkillCue('burst', { weaponId: 'classic' }).samples)
})

test('the existing finishes affect only classic and vandal, with a slot fallback for missing IDs', () => {
  for (const [weaponId, slot, burst] of [['classic', 2, true], ['classic', 2, false], ['vandal', 1, false]]) {
    const original = render(undefined, { slot, burst })
    assert.deepEqual(render(weaponId, { legacySkin: true, slot, burst }), original)
    assert.deepEqual(render('unknown', { slot, burst }), original)
    assert.notDeepEqual(render(weaponId, { slot, burst }), original)
  }
  assert.deepEqual(render('phantom', { legacySkin: true }), render('phantom'))
})

test('short, repeating cues stay below full scale over a sustained sequence', () => {
  for (const weaponId of ['stinger', 'spectre', 'bulldog', 'ares', 'odin', 'phantom', 'vandal', 'frenzy']) {
    const { samples, rate } = renderSkillCue('pulse', { weaponId })
    // Force all voices to overlap at 20 Hz, including their quiet room tails.
    const step = rate / 20
    const mix = new Float32Array(samples.length + step * 19)
    for (let n = 0; n < 20; n++)
      for (let i = 0; i < samples.length; i++) mix[n * step + i] += samples[i]
    assert.ok(mix.every((x) => Math.abs(x) < 0.9), weaponId)
  }
})
