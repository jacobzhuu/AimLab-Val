// Synthesize both stereo channels from the same original cue bank as the game.
// Run: node scripts/skills/audio.mjs /path/to/skills.f32
import { writeFileSync } from 'node:fs'
import { renderSkillCue, renderGlide } from '../../src/sound.js'
import { events, total, directions, flank } from './plan.js'

const rate = 32000
const output = new Float32Array(Math.round((total * rate) / 60) * 2)
function mix(frame, sample, pan = 0, gain = 1) {
  if (sample.rate !== rate) throw Error('Sample rate mismatch')
  const start = Math.round((frame * rate) / 60)
  for (let i = 0; i < sample.samples.length && i + start < output.length / 2; i++) {
    const pos = (i + start) * 2
    const level = sample.samples[i] * gain
    const angle = (Math.PI * (1 + pan * Math.exp(-i / (rate * 0.12)))) / 4
    output[pos] += level * Math.cos(angle)
    output[pos + 1] += level * Math.sin(angle)
  }
}
for (const [frame, name, dir, , burst] of events) {
  const pan =
    name === 'cloud'
      ? -0.3
      : name === 'wind'
        ? dir * 0.52
        : name === 'blade' && !burst
          ? frame === 1669
            ? 0.28
            : -0.28
          : 0
  const sample = renderSkillCue(name, { burst, count: burst ? 5 : 1 })
  if (name === 'tailwind') {
    const next = events.find(([at, cue]) => at > frame && (cue === 'tailwind' || cue === 'wind'))
    if (next?.[1] === 'wind') {
      const end = Math.round(((next[0] - frame) * rate) / 60)
      const fade = Math.round(0.018 * rate)
      for (let i = 0; i < fade; i++) sample.samples[end + i] *= Math.exp(-6 * i / fade)
      sample.samples = sample.samples.subarray(0, end + fade)
    }
  }
  mix(frame, sample, pan)
}
// Contact and transition times from scripts/skills/render.html's event log.
for (const [frame, name, pan] of [
  [33, 'cloudRelease', -0.3],
  [72, 'cloudBloom'],
  [400, 'land'],
  [1094, 'windStop', -0.4],
  [1175, 'windStop', 0.4],
  [1310, 'windStop'],
  [1312, 'wind'],
  [1334, 'windStop'],
  [1386, 'land'],
  [1496, 'windStop'],
  [1548, 'land'],
  [1696, 'stormReturn'],
  [1766, 'swap', 0.15],
  [1929, 'land'],
  [2079, 'land'],
  [2172, 'land'],
  ...directions.map(({ dash, x }) => [dash + 14, 'windStop', x * 0.4]),
  [flank + 36, 'start'],
])
  mix(frame, renderSkillCue(name), pan)
for (const step of [103, 125, 146, 167, 188, 209, 230, 263, 284, 305, 326, 347])
  mix(flank + step, renderSkillCue('step', { surface: step > 275 ? 'stone' : 'tile' }), 0, 0.45)
mix(313, renderGlide((369 - 313) / 60))
let peak = 0
for (const value of output) peak = Math.max(peak, Math.abs(value))
if (!(peak > 0)) throw Error('Empty or invalid audio')
for (let i = 0; i < output.length; i++) output[i] *= 0.83 / peak
writeFileSync(process.argv[2], new Uint8Array(output.buffer), { flag: 'wx' })
