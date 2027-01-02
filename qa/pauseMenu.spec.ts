import test from 'node:test'
import assert from 'node:assert/strict'
import {bindings,escapeAction,forecasts,gestures,links,lookScale,presets,savedLook,saveLook,sensitivity,tabs} from '../src/pauseMenu.ts'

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
  assert.deepEqual(tabs.map(t=>t.id),['world','places','transport','controls','settings'])
  assert.equal(new Set(tabs.map(t=>t.label)).size,tabs.length)
  // Portrait phones show the season buttons only after entering this tab.
  assert.match(tabs.find(t=>t.id==='world')!.label,/сезон/i)
})

test('touch help covers every way to move',()=>{
  const help=gestures.map(g=>g.join(' ')).join(' ')
  for(const word of ['джойстик','озирайтеся','Нітро','«Транспорт і камера»','гелікоптер'])assert.ok(help.includes(word),word)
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

test('the look sensitivity choice starts at 1 and survives a reload',()=>{
  const own=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const store=new Map<string,string>()
  const use=(get:()=>unknown)=>Object.defineProperty(globalThis,'localStorage',{configurable:true,get})
  try{
    use(()=>({getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v)}}))
    assert.equal(savedLook(),1)
    saveLook(1.7)
    assert.equal(savedLook(),1.7)
    for(const [raw,value] of [['9',2.5],['0.1',.4],['junk',1],['',1]] as const){
      store.set([...store.keys()][0],raw)
      assert.equal(savedLook(),value,raw)
    }
    use(()=>{throw Error('blocked')})
    saveLook(1.2)
    assert.equal(savedLook(),1,'a blocked store falls back to the default')
  }finally{
    if(own)Object.defineProperty(globalThis,'localStorage',own)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('menu links stay absolute, the standalone file has no site around it',()=>{
  assert.deepEqual(links.map(l=>l.href),['https://savelife.in.ua/donate/?utm_source=zp','https://www.vltansky.com/zp/changelog/','https://t.me/misto_ua_official','https://t.me/misto_ua_updates','https://github.com/vltansky/zp/blob/main/CONTRIBUTING.md','https://www.vltansky.com/zp/security/?lang=uk','https://github.com/vltansky/zp','https://www.vltansky.com/zp/terms/'])
  assert.deepEqual(links.filter(l=>'highlighted' in l).map(l=>l.label),['Спільнота в Telegram'])
})
