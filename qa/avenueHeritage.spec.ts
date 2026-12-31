import register from './avenueRegister.json' with {type:'json'}
import {avenueHeritage} from '../src/avenueHeritage.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle} from '../src/buildingStyle.ts'
import {surveyCity as city} from './surveyCity.ts'
import type {Building} from '../src/types.ts'

const blocks=new Map((city.buildings as Building[]).map(b=>[b.id,b]))
test('photo rows replace missing map levels on both sides of the old town',()=>{
  for(const [id,count] of [[206312495,2],[127596133,5],[279454652,5],[353746778,4],
    [353746780,4],[163935769,3],[353766693,4],[164041840,3]]){
    const b=blocks.get(id)!
    assert.equal(buildingStyle(b).levels,count,String(id))
    assert.equal(buildingStyle({...b,levels:7}).levels,7)
  }
})
test('the former hospital and AvtoZAZ club do not receive domestic fittings',()=>{
  for(const id of [353766693,3999289,163552853])assert.ok(buildingStyle(blocks.get(id)!).publicHall)
})
test('historic frontages keep street height without changing unrelated houses',()=>{
  for(const id of [164362728,114432057,176074424,47497960,163552843,163552835,163552839]){
    const b=blocks.get(id)!
    assert.ok(buildingStyle(b).rise>3.3,String(id))
    assert.equal(buildingStyle({...b,height:20}).rise,4)
  }
  assert.equal(buildingStyle({id:-1,type:'yes',p:[]}).levels,2)
})

// The municipal source contains two ensemble rows and five unnumbered
// industrial groups. They cannot be substituted for individual buildings.
test('every numbered municipal record and Commons addition resolves or has a stated exception',()=>{
  const expected=[4,6,9,15,...Array.from({length:38},(_,i)=>17+i),57,71,75,85,86,109,110,111,128,131]
  assert.deepEqual(new Set(register.flatMap(r=>r.row?[r.row]:[])),new Set(expected))
  assert.equal(new Set(register.map(r=>r.address)).size,69)
  assert.ok(register.every(r=>r.ways.length))
  const ids=new Set(register.flatMap(r=>r.ways))
  for(const id of ids){
    const b=blocks.get(id)!
    assert.ok(b,String(id))
    assert.ok(buildingStyle(b).levels>0)
  }
  // Металургів 18 is not in the register. Its front was read in the 2016 panorama (#395).
  const read=new Set([430218952])
  for(const [id,[edge,rows,rise]] of avenueHeritage){
    assert.ok(ids.has(id)||read.has(id),String(id))
    const b=blocks.get(id)!,style=buildingStyle(b)
    assert.equal(style.levels,rows,String(id))
    assert.equal(style.rise,rise,String(id))
    const [x,z]=b.p[edge], [u,v]=b.p[(edge+1)%b.p.length]
    assert.ok(Math.hypot(x-u,z-v)>5,String(id))
  }
})

// A number alone also matches side streets. Flag new candidates along
// the full road geometry for review without assigning them a facade.
test('new outlines with a registered number near Sobornyi require a map review',()=>{
  const assigned=new Set(register.flatMap(r=>r.ways))
  const normalize=(number:string)=>number.split('/')[0].replace(/[ -]/g,'')
  const numbers=new Set(register.map(r=>normalize(r.address)))
  const road=city.roads.filter(r=>r.name==='Соборний проспект'||r.name==='проспект Соборний')
    .flatMap(r=>r.p.slice(1).map(([x,z],i)=>{
      const [a,b]=r.p[i],u=x-a,v=z-b
      return {a,b,u,v,length:u*u+v*v}
    }))
  assert.ok(road.length)
  const candidates:number[]=[]
  for(const building of blocks.values()){
    if(!building.number||assigned.has(building.id)||!numbers.has(normalize(building.number)))continue
    if(building.p.some(([x,z])=>road.some(({a,b,u,v,length})=>{
      const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(length||1)))
      return (x-a-t*u)**2+(z-b-t*v)**2<60**2
    })))candidates.push(building.id)
  }
  // Side streets reuse the numbers. Veladis also has address 150 but
  // occupies a separate shell next to the residential tower.
  const adjacent=[60905948,107799717,114520208,129558979,157613082,163552836,
    164425763,235264258,428978148,769123812,1328912591,1343513105,1395492409]
  assert.deepEqual(new Set(candidates),new Set([...adjacent,1481463844]))
})

test('civic doors connect to the pavement with solid stairs on the surveyed edge',async()=>{
  const {entrances,stairs,tread}=await import('../src/entrances.ts')
  for(const [id,drop] of [[3999289,.73],[163552853,.46]]){
    const b=blocks.get(id)!
    const plan=stairs.get(id)
    assert.equal(plan?.edge,avenueHeritage.get(id)![0])
    const [entry]=entrances([b],()=>10)
    const at=(d:number)=>[entry.x-d*entry.v,entry.z+d*entry.u] as const
    let height=10
    for(let d=.5;d<plan!.landing+plan!.count*tread+.3;d+=.08){
      const point=at(d)
      const next=entry.ground(...point,10-drop)
      assert.ok(Math.abs(height-next)<.17)
      assert.ok(!entry.blocked(...point,.28))
      height=next
    }
    assert.ok(entry.blocked(...at(.8),1))
    assert.equal(height,10-drop)
  }
})

test('factory villas and quarter eight have distinct window counts',()=>{
  for(const [id,n] of [[476045791,1],[379448288,1],[430220907,5],[430218954,4],[163557387,4]]){
    assert.equal(buildingStyle(blocks.get(id)!).levels,n,String(id))
  }
  assert.equal(avenueHeritage.has(379448272),false)
})

test('raised sections stay on their own mapped roof at every distance',async()=>{
  const {avenueRoof}=await import('../src/avenueRoofPlan.ts')
  for(const [id,extra] of [[127596107,2],[162775557,2],[163552843,2],[163553744,1],[163557387,1],[163553688,1],[163552835,1]]){
    const b=blocks.get(id)!
    const roof=avenueRoof(b)!
    assert.ok(roof,String(id))
    assert.equal(roof.rows,extra,String(id))
    assert.equal(roof.ring.length,4)
    for(const [x,z] of roof.ring){
      let inside=false
      for(const [i,[a,c]] of b.p.entries()){
        const [u,v]=b.p[(i+1)%b.p.length]
        if((c>z)!==(v>z)&&x<a+(u-a)*(z-c)/(v-c))inside=!inside
      }
      assert.ok(inside,String(id))
    }
  }
  assert.equal(avenueRoof(blocks.get(162960849)!),undefined)
})
