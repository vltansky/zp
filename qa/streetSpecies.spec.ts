import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,isDrive,nearest} from '../src/geography.ts'
import {roadsideSpecies,viewedStreets} from '../src/streetSpecies.ts'
import streetCrowns from '../data/streetCrowns.json' with {type:'json'}
import {vergeCrowns} from '../src/vergeCrowns.ts'
import {besideAvenue} from '../src/avenueTrees.ts'
import {Species} from '../src/treeSurvey.ts'
import {blockBands} from '../src/blockSidewalk.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {polyakWalk} from '../src/polyakWalk.ts'
import {streetLimits} from '../src/streetPlan.ts'
import type {Point} from '../src/types.ts'

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')),w=new World(city)
// The outer kerb of the named road near [x,z], on a compass side. A divided
// road is two ways, so take the one furthest out on that side.
function kerb(name:string,x:number,z:number,bearing:number):[number,number]{
  const a=bearing*Math.PI/180,sx=Math.sin(a),sz=-Math.cos(a)
  let best=-Infinity,at:[number,number]=[0,0]
  for(const e of w.near(x,z).edges){
    if(e.r.name!==name)continue
    const [mx,mz]=nearest(x,z,e.a,e.b)
    if(Math.hypot(mx-x,mz-z)>30)continue
    const len=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),nx=-(e.b[1]-e.a[1])/len,nz=(e.b[0]-e.a[0])/len
    const s=(nx*sx+nz*sz>0?1:-1)*(e.r.w/2+2),p:[number,number]=[mx+nx*s,mz+nz*s]
    const out=(p[0]-x)*sx+(p[1]-z)*sz
    if(out>best){best=out;at=p}
  }
  return at
}
const at=(p:[number,number],h:number,seed=7)=>roadsideSpecies(w.near(...p).edges,...p,h,seed)

test('every viewed street is a named road of the map',()=>{
  const names=new Set(city.roads.map((r:{name?:string})=>r.name))
  assert.deepEqual(viewedStreets.filter(n=>!names.has(n)),[])
})
test('Peremohy keeps poplars on one kerb only',()=>{
  // Facing 129 degrees the poplars stood on the right, to the south-west.
  assert.equal(at(kerb('вулиця Перемоги',-501,105,219),18),Species.poplar)
  assert.equal(at(kerb('вулиця Перемоги',-501,105,39),18),Species.acacia)
  assert.equal(at(kerb('вулиця Перемоги',-501,105,219),6),Species.maple)
})
test('the reading ends where nobody looked',()=>{
  assert.equal(at(kerb('вулиця Перемоги',3000,2330,219),18),undefined)
  assert.equal(roadsideSpecies([],0,0,10,1),undefined)
})
test('added street trees stand on a viewed verge, apart and off the carriageway',()=>{
  assert.ok(streetCrowns.length>2000)
  const all=[...vergeCrowns.values()].flat()
  assert.equal(all.filter(r=>r[4]===4).length,streetCrowns.length)
  const bins=new Map<string,number[][]>()
  for(const [x,z] of all){
    const k=Math.floor(x/8)+','+Math.floor(z/8)
    bins.set(k,[...bins.get(k)??[],[x,z]])
  }
  for(const [x,z,h,d] of streetCrowns){
    const {edges}=w.near(x,z)
    assert.ok(h>=7&&h<=31&&d>=3&&d<=8)
    assert.ok(!besideAvenue(edges,x,z))
    assert.notEqual(roadsideSpecies(edges,x,z,h,0),undefined)
    for(const e of edges){
      const [a,b]=nearest(x,z,e.a,e.b)
      if(isDrive(e.r))assert.ok(Math.hypot(x-a,z-b)>e.r.w/2+.8,`tree on a road at ${x},${z}`)
    }
    const i=Math.floor(x/8),j=Math.floor(z/8)
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)for(const [a,b] of bins.get(u+','+v)??[])
      assert.ok(a===x&&b===z||Math.hypot(a-x,b-z)>=4.4,`crowded trunks at ${x},${z}`)
  }
})
test('added street trees leave pavements, stops and the Poliak walk passable',()=>{
  // The shipped map: its splits and additions decide where pavements run.
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const clear=(p:Point,a:Point,b:Point)=>{
    const q=nearest(...p,a,b)
    return Math.hypot(p[0]-q[0],p[1]-q[1])>=1
  }
  for(const [x,z] of streetCrowns){
    const p:Point=[x!,z!],c=w.near(...p),{onWalk,onPlatform}=streetLimits(c,w),where=`tree at ${p}`
    assert.ok(c.roads.every(r=>blockBands(r).every(b=>clear(p,b.a,b.b))),`${where} blocks a pavement`)
    assert.ok(polyakWalk.every((q,i)=>!i||clear(p,polyakWalk[i-1]!,q)),`${where} blocks the Poliak walk`)
    assert.ok(!onWalk(...p)&&!onPlatform(...p)&&!onPaving(pavement(w,c).walks,...p),`${where} stands on paving`)
  }
})
