import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,isDrive,type Edge} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {Traffic,type Motorist} from '../src/traffic.ts'
import {roadCrossings,roadClear,roadSlab} from '../src/roadOverpasses.ts'
import type {Road} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const edges=new Map<Road,Edge[]>()
for(const c of w.cells.values())for(const e of c.edges)if(e.r.bridge&&isDrive(e.r)){
  const list=edges.get(e.r)??edges.set(e.r,[]).get(e.r)!
  if(!list.includes(e))list.push(e)
}

// Crossings still below road clearance, keyed `deck/street`, with the floor
// they must keep. Each one is outside what a deck profile can fix alone.
const exceptions=new Map([
  // Its start abutment is 41 m from the street. A full lift needs an
  // embankment on the joining way 889621707.
  ['889621706/330616039',3.4],
  // Modern Balka bridge: modernBridges.ts draws its own deck from the ends.
  ['102420750/457855451',2.8],
  ['102420751/457855451',2.6],
  ['102420751/227396350',.5],
  // Dnipro HES crest: the dam owns its floor.
  ['368431593/87141800',1.6],
  // Short spans the DEM puts at street level: no ramp room for 5.2 m.
  ['263983534/949070054',-.4],
  ['387694544/387694545',-1.2],
  ['457855445/1171249041',-.1],
  ['457855448/1171249041',-.2],
])

function crossings(){
  const out=[]
  for(const [r] of w.bridges){
    if(!r.bridge||!isDrive(r))continue
    for(const c of roadCrossings(w.city.roads,r)){
      const e=edges.get(r)!.find(e=>c.s>=e.start-1e-6&&c.s<=e.start+e.len+1e-6)!
      const street=w.height(c.x,c.z)
      out.push({key:r.id+'/'+c.under.id,x:c.x,z:c.z,street,clear:w.deck(e,(c.s-e.start)/e.len)-roadSlab-street})
    }
  }
  return out
}

test('every road deck clears the streets it crosses, apart from recorded exceptions',()=>{
  const all=crossings(),low=new Map<string,number>()
  for(const c of all)if(c.clear<roadClear-.01)low.set(c.key,Math.min(low.get(c.key)??Infinity,c.clear))
  assert.ok(all.length>20,'crossings found: '+all.length)
  assert.deepEqual([...low.keys()].sort(),[...exceptions.keys()].sort())
  for(const [key,clear] of low)assert.ok(clear>=exceptions.get(key)!,key+' fell to '+clear.toFixed(2))
})

test('road deck profiles keep their surveyed end heights',()=>{
  for(const [r,{ends}] of w.deckProfiles)assert.deepEqual(ends,w.bridges.get(r),String(r.id))
})

test('the street below the Sichi ramp stays at street level and open',()=>{
  const c=crossings().find(c=>c.key==='97232881/88536883')!
  const p=new Player(w)
  p.x=c.x;p.z=c.z;p.y=c.street
  assert.ok(Math.abs(w.ground(c.x,c.z,c.street,true)-c.street)<.5)
  assert.ok(w.ground(c.x,c.z,undefined,true)>c.street+roadClear)
  assert.ok(p.free(c.x,c.z,false))
  assert.ok(p.free(c.x,c.z,true,0))
})

test('deck traffic and street traffic do not block each other',()=>{
  const c=crossings().find(c=>c.key==='97232881/88536883')!
  const deck=[...w.bridges.keys()].find(r=>r.id===97232881)!
  const traffic=new Traffic(w)
  traffic.cars=[{x:c.x,z:c.z,u:1,v:0,lane:{road:deck}} as unknown as Motorist]
  assert.ok(traffic.obstacle(c.x,c.z,.93))
  assert.ok(!traffic.obstacle(c.x,c.z,.93,undefined,c.street))
  assert.ok(traffic.obstacle(c.x,c.z,.93,undefined,w.ground(c.x,c.z,undefined,true)))
})
