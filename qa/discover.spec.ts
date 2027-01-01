import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {test} from 'node:test'
import {closest,dwell,finder} from '../src/discover/finder.ts'
import {diary,parse,storageKey} from '../src/discover/diary.ts'
import {discoveries,kinds} from '../src/discover/places.ts'
import {shape} from '../src/controlIcons.ts'
import {album} from '../src/album.ts'
import {atlasPois} from '../src/atlasPois.ts'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {route} from '../src/games/route.ts'
import {challenges} from '../src/discover/challenges.ts'
import {gathering} from '../src/discover/gather.ts'
import {every} from '../src/discover/joint.ts'
import {packedWorld} from './packedWorld.ts'

const world=packedWorld.world

test('every place can be reached on foot, and tells a sourced story',()=>{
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
    assert.ok(d.hint&&shape(d.kind),d.id+' has no line or icon')
    let free=0
    for(const [x,z] of d.at)for(let k=0;k<16;k++)for(const part of [.3,.6,.9]){
      const px=x+Math.sin(k*Math.PI/8)*d.reach*part,pz=z+Math.cos(k*Math.PI/8)*d.reach*part
      assert.ok(px>l&&px<r&&pz>t&&pz<b,d.id+' lies past the edge of the map')
      if(!world.wall(px,pz,.4)&&!world.wet(px,pz))free++
    }
    assert.ok(free>=8,d.id+' has no free ground: '+free)
  }
})
test('every photograph names its author, licence and page, and stays small',()=>{
  const code=readFileSync('src/discover/photos.ts','utf8'),lines=code.split('\n').filter(l=>/\{src:\w+,/.test(l))
  const files=[...code.matchAll(/from '\.\.\/\.\.\/(assets\/places\/[\w-]+\.webp)'/g)].map(m=>m[1])
  assert.equal(files.length,lines.length)
  assert.deepEqual(readdirSync('assets/places').map(f=>'assets/places/'+f).sort(),[...files].sort(),'a picture nobody shows')
  for(const f of files)assert.ok(statSync(f).size<220_000,f+' is too heavy')
  for(const l of lines){
    assert.match(l,/year:(1[89]|20)\d\d,author:['"].+['"],licence:'(CC BY(-SA)? \d\.\d|CC0|Public domain)'/,l)
    assert.match(l,/page:'https:\/\/commons\.wikimedia\.org\/wiki\/File:/,l)
    if(l.includes("licence:'CC"))assert.match(l,/terms:'https:\/\/creativecommons\.org\//,l)
  }
  const ids=[...code.matchAll(/^  '?([\w-]+)'?:\[\{src/gm)].map(m=>m[1])
  for(const id of ids)assert.ok([...discoveries,...album].some(d=>d.id===id),id+' has a photograph but no story')
})
// Named on the map, yet without a story. docs/discoveries.md tells more about the sources.
const untold=new Map([
  ['w311086705','district registry office, no sourced story for the diary'],
  ['home','a home, not a sight'],['alef','a school'],['zieit','a private institute'],['college','a college, no sourced story'],
  ['damba','a street'],['april','a street'],['balka','a green, no dated source'],
  ['metalurh','no dated source'],['plane','sources disagree about the aircraft'],['bucket','too few facts'],
  ['cross','a memorial to the dead is not for collecting'],['n6514842637','the defenders\u2019 alley, for the same reason'],
  ['lakhtynskyi-kurhan','the burial mound is a map landmark, not a collectible'],
  ['w199831091','the cemetery is a wayfinding landmark only, out of respect for those buried there'],
  ['n12090441814','sources disagree about the year'],['n14076500539','sources disagree about the year'],
  ['n6534024185','sources disagree about the stones'],['w162939766','no history found'],['w312042813','no history found']
])
test('every well-known place on the map tells a story, or says why not',()=>{
  const known=[...atlasPois(world).filter(p=>p.kind==='landmark'),...world.city.places.map(p=>({id:p.id,label:p.name,p:p.target}))]
  // A few metres of slack: a map label sits on the building, a story may start at its gate.
  const told=(p:readonly [number,number])=>discoveries.some(d=>closest(d,p[0],p[1]).d<=d.reach+5)
  assert.ok(known.length>40,'only '+known.length+' places looked at')
  assert.deepEqual(known.filter(k=>!told(k.p)&&!untold.has(k.id)).map(k=>k.id+' '+k.label),[],'no story and no reason')
  for(const id of untold.keys()){
    const place=known.find(k=>k.id===id)
    assert.ok(place&&!told(place.p),id+' no longer needs its excuse')
  }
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
test('every timed route joins two places far enough apart to be worth a run',()=>{
  const pages=[...discoveries,...album]
  assert.equal(new Set(challenges.map(c=>c.id)).size,challenges.length)
  for(const c of challenges){
    assert.ok(!['home','april','damba'].includes(c.id),c.id+' shares its record with a route of the map')
    const from=pages.find(d=>d.id===c.from)!.at[0],to=pages.find(d=>d.id===c.to)!.at.at(-1)!
    const far=Math.hypot(from[0]-to[0],from[1]-to[1])
    assert.ok(far>(c.drive?500:400)&&far<(c.drive?10000:1200),c.id+': '+far)
    const [a,b]=[from,to].map(p=>arrivalSpot(world,p,c.drive))
    assert.ok(a&&b,c.id+' has no place to stop')
    // The station square, for one, has no mapped way out for a car.
    if(c.drive)assert.ok(route(world,[a.x,a.z],[b.x,b.z]),c.id+' has no road')
  }
})

test('the shared start of every timed route runs a frame',t=>{
  const player={world,x:0,z:0,drive:true},nothing=()=>{}
  t.mock.timers.enable({apis:['Date']})
  for(let i=0;i<challenges.length;i++){
    t.mock.timers.setTime(i*every+every/2)
    const g=gathering({player,atlas:{},toast:nothing} as never,{} as never,nothing,()=>false,nothing,nothing)
    g.frame(1,false)
    assert.ok(g.title)
  }
})
