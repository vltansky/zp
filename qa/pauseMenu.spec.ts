import test from 'node:test'
import assert from 'node:assert/strict'
import {bindings,escapeAction,forecasts,gestures,links,lookScale,presets,sensitivity,stepTab,tabs} from '../src/pauseMenu.ts'

const closed={sub:false,pause:false,title:false,clean:false}
test('escape closes the topmost layer before opening the pause menu',()=>{
  assert.equal(escapeAction(closed),'pause')
  assert.equal(escapeAction({...closed,pause:true}),'resume')
  // A map opened from the pause menu closes natively and reveals the menu.
  assert.equal(escapeAction({...closed,pause:true,sub:true}),'native')
  assert.equal(escapeAction({...closed,sub:true}),'native')
  assert.equal(escapeAction({...closed,title:true}),'play')
  assert.equal(escapeAction({...closed,title:true,pause:true}),'resume')
  assert.equal(escapeAction({...closed,clean:true}),'show')
})

test('world, places and transport are top-level tabs, not settings',()=>{
  assert.deepEqual(tabs.map(t=>t.id),['world','places','transport','summer','controls','settings'])
  assert.equal(new Set(tabs.map(t=>t.label)).size,tabs.length)
})

test('phone tiles have a caption that fits, and touch help covers every way to move',()=>{
  // Налаштування is the longest word a quarter of a 320 px screen can hold.
  for(const t of tabs)assert.ok(t.short.length<=12&&!t.short.includes(' '),t.short)
  assert.equal(new Set(tabs.map(t=>t.short)).size,tabs.length)
  const help=gestures.map(g=>g.join(' ')).join(' ')
  for(const word of ['джойстик','озирайтеся','Нітро','«Транспорт і камера»','гелікоптер'])assert.ok(help.includes(word),word)
})

test('tab keys wrap and jump to the ends',()=>{
  assert.equal(stepTab(0,'ArrowUp',5),4)
  assert.equal(stepTab(4,'ArrowDown',5),0)
  assert.equal(stepTab(2,'ArrowDown',5),3)
  assert.equal(stepTab(3,'Home',5),0)
  assert.equal(stepTab(1,'End',5),4)
  assert.equal(stepTab(1,'Enter',5),undefined)
})

test('time presets and forecasts stay within what the sky accepts',()=>{
  for(const [,hour] of presets)assert.ok(hour>=0&&hour<24)
  assert.deepEqual(forecasts.map(f=>f[0]),['Clear','Overcast','Rain','Storm','Mist'])
})

test('the places reference advertises both maps and address search',()=>{
  assert.deepEqual(bindings.find(([name])=>name==='Місця')?.[1],
    [['M','Тривимірна мапа'],['Shift+M','Мапа місць'],['/','Пошук адреси']])
})

test('the key reference lists the menu, transport and map keys',()=>{
  const keys=bindings.flatMap(([,rows])=>rows.map(([k])=>k))
  for(const k of ['Esc','V','M','E','W A S D','↑ ↓ ← →','I','P','Back · Start','R3'])assert.ok(keys.includes(k),k)
})

test('mouse sensitivity clamps to the slider range',()=>{
  assert.equal(lookScale(9),sensitivity.max)
  assert.equal(lookScale(.1),sensitivity.min)
  assert.equal(lookScale(1.3),1.3)
  assert.equal(lookScale(Number.NaN),sensitivity.initial)
})

test('menu links stay absolute, the standalone file has no site around it',()=>{
  assert.deepEqual(links.map(l=>l.href),['https://savelife.in.ua/donate/','https://www.vltansky.com/zp/changelog/','https://t.me/zp_game_updates','https://github.com/vltansky/zp'])
})
