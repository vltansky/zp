import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {closest,dwell,finder} from '../src/discover/finder.ts'
import {rough} from '../src/discover/rough.ts'
import {diary,parse,storageKey} from '../src/discover/diary.ts'
import {discoveries,kinds} from '../src/discover/places.ts'
import {album} from '../src/album.ts'
import {packedWorld} from './packedWorld.ts'

const world=packedWorld.world

test('every place can be reached on foot, tells a sourced story and keeps its name secret',()=>{
  const notes=readFileSync('docs/discoveries.md','utf8')
  const [l,t,r,b]=world.city.bounds
  assert.equal(new Set(discoveries.map(d=>d.id)).size,discoveries.length)
  for(const d of discoveries){
    assert.match(d.id,/^[\w-]{1,24}$/,'telemetry drops '+d.id)
    assert.ok(kinds[d.kind]&&d.title&&d.story.length&&d.source.length&&d.at.length,d.id)
    for(const [name,url] of d.source){
      assert.ok(name&&new URL(url).protocol==='https:',d.id)
      assert.ok(notes.includes(decodeURI(url)),'docs/discoveries.md lacks the source of '+d.id+': '+url)
    }
    assert.ok(!d.hint.toLowerCase().includes(d.title.toLowerCase()),d.id+' names itself in the hint')
    let free=0
    for(const [x,z] of d.at)for(let k=0;k<16;k++)for(const part of [.3,.6,.9]){
      const px=x+Math.sin(k*Math.PI/8)*d.reach*part,pz=z+Math.cos(k*Math.PI/8)*d.reach*part
      assert.ok(px>l&&px<r&&pz>t&&pz<b,d.id+' lies past the edge of the map')
      if(!world.wall(px,pz,.4)&&!world.wet(px,pz))free++
    }
    assert.ok(free>=8,d.id+' has no free ground: '+free)
  }
})
test('the rough circle on the map holds its place without pointing at it',()=>{
  const all=[...discoveries,...album].filter(d=>d.at.length)
  for(const d of all){
    const {p:[x,z],r}=rough(d),off=closest(d,x,z).d
    assert.ok(Math.hypot(d.at[d.at.length>>1][0]-x,d.at[d.at.length>>1][1]-z)<r*.9,d.id+' lies outside its circle')
    assert.ok(off>r*.2,d.id+' stands in the middle: '+off)
    assert.deepEqual(rough(d),rough(d))
  }
  assert.ok(discoveries.filter(d=>d.hidden).length>=4)
})
test('two places never share the ground, so none hides another',()=>{
  for(const a of discoveries)for(const b of discoveries)if(a!==b)for(const [x,z] of a.at)
    assert.ok(closest(b,x,z).d>b.reach,a.id+' stands inside '+b.id)
})
test('a place is found by staying, once per visit, and along the whole line',()=>{
  const spots=[{id:'line',at:[[0,0],[100,0]],reach:10},{id:'dot',at:[[300,0]],reach:20}] as const
  const f=finder(spots),stay=(x:number,z:number,seconds:number)=>{
    const got:string[]=[]
    for(let s=0;s<seconds;s+=.2){const d=f.step(x,z,.2);if(d)got.push(d.id)}
    return got
  }
  assert.deepEqual(stay(50,9,.8),[],'too short');assert.equal(f.here,undefined)
  assert.deepEqual(stay(200,0,1),[])
  assert.deepEqual(stay(50,9,dwell+1),['line']);assert.equal(f.here?.id,'line')
  assert.deepEqual(stay(90,-9,5),[],'the same visit')
  assert.deepEqual(stay(300,5,3),['dot'])
  assert.deepEqual(stay(50,0,3),['line'],'a new visit')
  f.leave();assert.equal(f.here,undefined)
})
test('the diary survives a reload, another tab, a spoiled record and blocked storage',()=>{
  const kept=new Map<string,string>()
  const storage={getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>void kept.set(k,v)}
  const a=diary(()=>storage),b=diary(()=>storage)
  assert.equal(a.find('dam',5),true);assert.equal(a.find('dam',9),false)
  assert.equal(b.find('clock',7),true)
  a.read('dam');a.read('sich')
  const again=diary(()=>storage)
  assert.deepEqual([again.entry('dam'),again.entry('clock'),again.has('sich')],[{at:5,read:true},{at:7},false])
  kept.set(storageKey,JSON.stringify({gone:{at:3},bad:4,worse:{at:'x'}}))
  assert.deepEqual(parse(kept.get(storageKey)!),{gone:{at:3}})
  assert.deepEqual([parse('{'),parse('[]'),parse('null'),parse(null)],[{},{},{},{}])
  const none=diary(()=>{throw new Error('blocked')})
  assert.equal(none.saved,false);assert.equal(none.find('dam'),true);assert.equal(none.has('dam'),true);assert.equal(none.saved,false)
})
