import assert from 'node:assert/strict'
import test from 'node:test'

// Just enough page for the loading meter: one track, its warning and its notes.
class Node extends EventTarget{
  id='';textContent='';children:(Node|string)[]=[];parentNode?:Node;style={}
  append(...items:(Node|string)[]){
    for(const item of items){if(typeof item!=='string')item.parentNode=this;this.children.push(item)}
  }
  remove(){const up=this.parentNode;if(up)up.children=up.children.filter(c=>c!==this);this.parentNode=undefined}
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
const {progress,startup}=await import('../src/startup.ts')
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
