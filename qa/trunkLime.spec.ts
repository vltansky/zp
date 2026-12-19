import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {limed,typed} from '../src/doorPlan.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {flaredTrunk,limeBand} from '../src/rootFlare.ts'
import type {City} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)
const homes=world.city.buildings.filter(b=>typed(world,b))
const gap=(x:number,z:number)=>Math.min(...homes.map(b=>Math.min(...b.p.map((a,i)=>distance([x,z],nearest(x,z,a,b.p[(i+1)%b.p.length]))))))

// Class: surveyed yard crowns within 30 m of a typed avenue home
// (docs/places/yard-lime.md). Four in five are limed, none elsewhere.
test('yard trees by avenue homes are limed, trees elsewhere are not',()=>{
  let yard=0,lit=0,stray=0
  for(const [i,j,encoded] of world.city.trees?.pages??[])for(const [x,z] of decodeCrowns(i,j,encoded)){
    const on=limed(world,x,z)
    if(Math.abs(x)>6000||Math.abs(z)>6000)continue
    const near=on||homes.some(b=>Math.hypot(b.p[0][0]-x,b.p[0][1]-z)<150)?gap(x,z)<30:false
    if(near){yard++;if(on)lit++}else if(on)stray++
  }
  assert.equal(stray,0)
  assert.ok(yard>1500,`${yard} yard crowns`)
  assert.ok(lit/yard>.75&&lit/yard<.85,`${lit} of ${yard} limed`)
})

test('the lime band covers the flared stem and ends near 1.25 m',()=>{
  const radius=(g:typeof flaredTrunk,y:number)=>{
    // Mean radius of the ring nearest to height y in trunk space.
    const p=g.getAttribute('position'),ring:number[]=[]
    let best=Infinity
    for(let i=0;i<p.count;i++)best=Math.min(best,Math.abs(p.getY(i)-y))
    for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y)-best<1e-6)ring.push(Math.hypot(p.getX(i),p.getZ(i)))
    return ring.reduce((s,r)=>s+r,0)/ring.length
  }
  for(const trunk of [2.5,3.5,4.2,5.9,8]){
    const band=limeBand(trunk)
    const p=band.getAttribute('position')
    let top=-Infinity
    for(let i=0;i<p.count;i++)top=Math.max(top,p.getY(i))
    const above=(top+.5)*trunk-.06*trunk
    assert.ok(above>.75&&above<1.6,`band ends ${above.toFixed(2)} m above grade on a ${trunk} m stem`)
    for(const y of [-.5,-.35])assert.ok(radius(band,y)>radius(flaredTrunk,y),`bark shows through at ${y}`)
  }
})
