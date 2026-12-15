import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { presentationIds as ids } from '../../src/assets/first-person/catalog.js'
import { arsenal } from '../../src/gameplay/catalogData.js'

const options=ids.map(id=>'<option value="'+id+'"'+(id==='warden'?' selected':'')+'>'+arsenal[id].name+'</option>').join('')
const reference='data:image/webp;base64,'+readFileSync('../media/参考素材/购买界面.webp').toString('base64')
const template=readFileSync(new URL('./shop-compare.html',import.meta.url),'utf8')
const game=readFileSync('dist/IndoorRange.html','utf8')
// Allow a keyboard- and pointer-independent preview to exhibit the production hover styling.
// The sandbox is origin-isolated, so the game cannot access or overwrite any user preferences.
const preview = game.replace(/(\.shop-card\.viewing(?:\[aria-pressed=false\])?):is\(:hover,:focus-visible\)/g,'$1:is(:hover,:focus-visible,.audit-hover)').replace('</body>',() => `<script>
  let active='warden'
  function display() {
    const cards=[...document.querySelectorAll('.shop-card')]
    const selected=cards.find(button=>button.dataset.weapon===active)
    if (!selected) return
    for (const button of cards) button.classList.toggle('audit-hover',button===selected)
    selected.dispatchEvent(new Event('pointerenter'))
  }
  addEventListener('message',event=>{
    if(event.source!==parent || typeof event.data?.weapon!=='string') return
    active=event.data.weapon
    display()
  })
  function openShop(){
    if(document.getElementById('loading')) return
    const open=document.getElementById('gearMenu')
    if(!open) return
    observer.disconnect()
    open.click()
    display()
  }
  const observer=new MutationObserver(openShop)
  observer.observe(document.getElementById('app'), {childList:true,subtree:true})
  openShop()
</script></body>`)
if((preview.match(/\.audit-hover/g)||[]).length<2) throw Error('商店样式结构已变，请复核悬停状态')
const page=template.replace('<!-- options -->',()=>options).replace('__SHEET__',()=>reference).replace('__GAME__',()=>JSON.stringify(preview).replaceAll('<','\\u003c'))
const output=resolve('../media/购买界面复核.html')
writeFileSync(output,page)
console.log(output)
