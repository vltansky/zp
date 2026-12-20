import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {flatWindows,flats,soundSources,soundVoices,televisionHours,type Scene} from '../src/soundScene.ts'
import {World} from '../src/geography.ts'
import {cityPayload} from '../cityPayload.mjs'

const evening:Scene={hour:20,rain:false,open:.2,traffic:.2,height:0,inside:false,roof:false,gust:.4}
const wall=[{type:'flat',p:[6,0]},{type:'flat',p:[12,0]},{type:'flat',p:[-30,0]}] as const

test('one muffled television plays from the nearest flat window on a dry evening only',()=>{
  const tv=(scene:Scene,x=0)=>soundVoices({x,z:0,yaw:0},wall,[],scene).filter(v=>v.layer==='television')
  const on=tv(evening)
  assert.equal(on.length,1)
  assert.deepEqual([on[0].row.x,on[0].row.z],[6,0])
  assert.ok(on[0].row.freq!<900&&on[0].row.pulse!>3,'a low band with a syllable gate')
  assert.equal(tv({...evening,rain:true}).length,0)
  for(const hour of [9,14,18,23.6,2])assert.equal(tv({...evening,hour}).length,0,String(hour))
  assert.equal(tv(evening,60).length,0,'out of earshot')
  assert.ok(televisionHours(18.5,false)&&televisionHours(23.4,false))
})

test('every block of flats in the city offers windows along its long walls',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const blocks=w.city.buildings.filter(flats)
  assert.ok(blocks.length>1100,String(blocks.length))
  let silent=0
  for(const b of blocks){
    const points=flatWindows(b.p)
    const longest=Math.max(...b.p.map(([x,z],k)=>{const [u,v]=b.p[(k+1)%b.p.length];return Math.hypot(u-x,v-z)}))
    if(longest<12){silent++;assert.equal(points.length,0);continue}
    assert.ok(points.length>=1,String(b.id))
    // Never more than one point per 12 m of qualifying wall.
    assert.ok(points.length<=Math.ceil(b.p.length*longest/12),String(b.id))
  }
  // Small towers and sheds tagged as flats have no 12 m wall.
  assert.ok(silent<blocks.length*.05,`${silent} blocks without a long wall`)
  // The indexed sound field sees them around the start of the walk home.
  const home=w.city.places[0].p
  const around=soundSources(w,[])({x:home[0],z:home[1],yaw:0})
  assert.ok(around.some(s=>s.type==='flat'))
})
