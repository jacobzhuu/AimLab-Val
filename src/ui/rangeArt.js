import { agent } from '../gameplay/catalogData.js'

// These sprites use the supplied gameplay frame and shop sheet. Both are bundled
// by CSS so Node can also render the markup without a browser or file loader.
export const portrait = () => `<span class="range-portrait" role="img" aria-label="${agent.name}"></span>`
export const abilityIcon = (key) => `<i class="ability-mark" data-icon="${key}" aria-hidden="true"></i>`
export const profile = (id) => `<span class="shop-art" data-art="${id}" aria-hidden="true"></span>`
