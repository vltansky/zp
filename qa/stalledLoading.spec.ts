import assert from 'node:assert/strict'
import test from 'node:test'

// Just enough page for the loading meter: one track, its warning and its notes.
class Node extends EventTarget{
  id='';textContent='';children:(Node|string)[]=[];parentNode?:Node;style={}
  append(...items:(Node|string)[]){
    for(const item of items){if(typeof item!=='string')item.parentNode=this;this.children.push(item)}
  }
  remove(){const up=this.parentNode;if(up)up.children=up.children.filter(c=>c!==this);this.parentNode=undefined}
  replaceChildren(...items:(Node|string)[]){this.children=[];this.append(...items)}
  find(id:string):Node|undefined{
    if(this.id===id)return this
    for(const child of this.children)if(typeof child!=='string'){const hit=child.find(id);if(hit)return hit}
  }
}
const body=new Node(),track=new Node()
body.append(track)
const page=Object.assign(new EventTarget(),{hidden:false,createElement:()=>new Node(),
  getElementById:(id:string)=>body.find(id)??null,
  querySelector:(css:string)=>css.endsWith('.loadTrack')?track:null})
Object.assign(globalThis,{document:page,window:globalThis})
const {failed,progress,startup}=await import('../src/startup.ts')
const warning=()=>body.find('loadingWarning')?.children[0]
const show=(hidden:boolean)=>{page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'))}

test('a long load warns about its real problem, and only a player who is looking',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  startup.stage='city'
  progress(30)
  t.mock.timers.tick(60000)
  assert.match(String(warning()),/з’єднання/,'a download may be the network')

  progress(94)
  assert.equal(warning(),undefined)
  t.mock.timers.tick(60000)
  assert.match(String(warning()),/графіки/)
  assert.doesNotMatch(String(warning()),/з’єднання/,'nothing is downloading at the first frames')

  progress(95)
  show(true)
  t.mock.timers.tick(200000)
  assert.equal(warning(),undefined,'a hidden page draws nothing and is not stalled')
  show(false)
  t.mock.timers.tick(59000)
  assert.equal(warning(),undefined)
  t.mock.timers.tick(1000)
  assert.match(String(warning()),/графіки/,'the minute starts again on return')

  progress(96)
  const lost=new Node();lost.id='lost';body.append(lost)
  t.mock.timers.tick(200000)
  assert.equal(warning(),undefined,'a lost picture already has its own note')
})

test('the lobby keeps the warning back until the last button, but reports the stuck load at once',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const settled=()=>new Promise(done=>setImmediate(done))
  let go!:()=>void
  const open=()=>{startup.lobby={ready:new Promise<void>(done=>go=done)} as unknown as typeof startup.lobby}
  t.after(()=>{startup.lobby=undefined})
  body.find('lost')?.remove()
  // A new stage starts the count from zero.
  startup.stage='street';progress(1)
  startup.stage='city'
  open();progress(50)
  t.mock.timers.tick(60000)
  await settled()
  assert.equal(warning(),undefined,'still choosing')
  go();await settled()
  assert.ok(warning(),'stuck for a minute, and now the player waits')

  open();progress(60)
  t.mock.timers.tick(60000)
  progress(70)
  go();await settled()
  assert.equal(warning(),undefined,'it moved on before the button')
  t.mock.timers.tick(60000)
  await settled()
  assert.ok(warning(),'stuck after the button')
  progress(100)
})

test('a file that arrives after the error does not put a second message under it',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  t.mock.method(console,'error',()=>{})
  Object.assign(globalThis,{location:{protocol:'file:',search:''}})
  for(const note of ['lost','loadingWarning'])body.find(note)?.remove()
  delete startup.lobby
  startup.stage='street'
  progress(5)
  startup.stage='city'
  progress(60)
  failed(Error('Image HTTP 429'))
  progress(70)
  t.mock.timers.tick(200000)
  assert.match(String(track.children[0]),/Не вдалося завантажити місто/)
  assert.equal(warning(),undefined)
})
