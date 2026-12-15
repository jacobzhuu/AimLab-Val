// Keep the standalone game offline. Only the explicit sync command talks to the API.
// Key the local inventory by stable UUIDs, never by a translated name, row or array index.
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const weaponIds = {
  classic: '29a0cfab-485b-f5d5-779a-b59f85e204a8',
  shorty: '42da8ccc-40d5-affc-beec-15aa47b42eda',
  frenzy: '44d4e95c-4157-0037-81b2-17841bf2e8e3',
  ghost: '1baa85b4-4c70-1284-64bb-6481dfc3bb4e',
  bandit: '410b2e0b-4ceb-1321-1727-20858f7f3477',
  sheriff: 'e336c6b8-418d-9340-d77f-7a9e4cfe0702',
  stinger: 'f7e1b454-4ad4-1063-ec0a-159e56b58941',
  spectre: '462080d1-4035-2937-7c09-27aa2a5c27a7',
  bucky: '910be174-449b-c412-ab22-d0873436b21b',
  judge: 'ec845bf4-4f79-ddda-a3da-0db3774b2794',
  bulldog: 'ae3de142-4d85-2547-dd26-4e90bed35cf7',
  guardian: '4ade7faa-4cf1-8376-95ef-39884480959b',
  phantom: 'ee8e8d15-496b-07ac-e5f6-8fae5d4c7b1a',
  vandal: '9c82e19d-4575-0200-1a81-3eacf00cf872',
  warden: '8db0a1bf-4a50-832a-4566-faaaa6d250ca',
  marshal: 'c4883e50-4494-202c-3ec3-6b8a9284f00b',
  outlaw: '5f0aaf7a-4289-3998-d5ff-eb9a5cf7ef5c',
  operator: 'a03b24d3-4319-996d-0f8c-94bbfba1dfc7',
  ares: '55d8a0f4-4274-ca67-fe2c-06ab45efdf58',
  odin: '63e6c2b6-4a8e-869c-3d4c-e38355226584',
}
const armorIds = {
  light: '4dec83d5-4902-9ab3-bed6-a7a390761157',
  regen: 'b1b9086d-41bd-a516-5d29-e3b34a6f1644',
  heavy: '822bcab2-40a2-324e-c137-e09195ad7692',
}
const skinIds = {
  vandal: '000ad7b1-44b0-9345-ea47-9cbd7dcdbb38',
  classic: 'd653f4a7-4e92-2559-0a97-2c9d46d009b3',
  knife: 'e37229ed-4ddf-5e7e-e744-8fba60fa2c37',
}
const skillSlots = { cloud: 'Grenade', lift: 'Ability1', gust: 'Ability2', storm: 'Ultimate', drift: 'Passive' }
const mapValues = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([key, id]) => [key, fn(id, key)]))

// These short labels go into the existing markup. Never import HTML, descriptions,
// media URLs or other fields from the response into the game.
function label(value) {
  if (typeof value !== 'string' || !/^[\p{L}\p{N} ·-]{1,32}$/u.test(value) || !value.trim())
    throw Error('Invalid catalog label: ' + value)
  return value
}
function offer(item) {
  const { cost, categoryText } = item.shopData
  if (!Number.isSafeInteger(cost) || cost < 0) throw Error('Invalid price: ' + item.uuid)
  return { name: label(item.displayName), price: cost, categoryText: label(categoryText) }
}
export function normalize({ version, weapons, gear, agents }) {
  if (!/^\d+(\.\d+){3}$/.test(version.version)) throw Error('Invalid catalog version')
  const lookup = (items, value, key = 'uuid') => {
    const rows = items.filter((item) => item[key] === value)
    if (rows.length !== 1) throw Error('Missing or ambiguous item: ' + value)
    return rows[0]
  }
  const agent = lookup(agents.filter((a) => a.isPlayableCharacter), 'add6443a-41bd-e414-f6ad-e58d267f4e95')
  const colors = agent.backgroundGradientColors.slice(0, 2)
  if (colors.length !== 2 || colors.some((v) => !/^[a-f0-9]{8}$/i.test(v))) throw Error('Invalid agent colors')
  const arsenal = mapValues(weaponIds, (uuid) => {
    const item = lookup(weapons, uuid)
    const category = item.category.split('::').pop().toLowerCase()
    if (!['sidearm', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy'].includes(category))
      throw Error('Invalid category: ' + category)
    return { ...offer(item), category }
  })
  const armor = mapValues(armorIds, (uuid) => offer(lookup(gear, uuid)))
  const skins = mapValues(skinIds, (uuid, id) => {
    const owner = lookup(weapons, weaponIds[id] ?? '2f59173c-4bed-b6c3-2191-dea9b58be9c7')
    return label(lookup(owner.skins, uuid).displayName)
  })
  const abilities = mapValues(skillSlots, (slot) => label(lookup(agent.abilities, slot, 'slot').displayName))
  return {
    arsenal, armor, skins, abilities,
    agent: { name: label(agent.displayName), role: label(agent.role.displayName), colors: colors.map((v) => '#' + v.slice(0, 6)) },
  }
}

async function request(endpoint) {
  const response = await fetch('https://valorant-api.com/v1/' + endpoint + '?language=zh-CN', {
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error(endpoint + ': HTTP ' + response.status)
  return [endpoint, (await response.json()).data]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const source = Object.fromEntries(await Promise.all(['version', 'weapons', 'gear', 'agents'].map(request)))
  const tables = normalize(source)
  const lines = ['// Valorant-API zh-CN ' + source.version.version + ' · npm run sync:catalog']
  for (const [table, data] of Object.entries(tables)) {
    lines.push('export const ' + table + ' = {')
    for (const [key, value] of Object.entries(data)) lines.push('  ' + key + ': ' + JSON.stringify(value) + ',')
    lines.push('}')
  }
  await writeFile(new URL('../src/gameplay/catalogData.js', import.meta.url), lines.join('\n') + '\n')
  console.log(lines[0])
}
