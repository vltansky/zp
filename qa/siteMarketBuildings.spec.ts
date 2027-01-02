import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {bazaarAt} from '../src/bazaarGrounds.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {marketHalls} from '../src/places/scenery/marketHalls.ts'
import {centre,half,motorHall,portal} from '../src/places/entrances/marketBuildings.ts'
import type {Doorway} from '../src/doorways.ts'

const {world}=packedWorld
test('no market building with a domestic facade, including tagged parts shops and named halls',()=>{
  const missed:number[]=[]
  for(const b of world.city.buildings){
    const x=b.p.reduce((s,p)=>s+p[0],0)/b.p.length,z=b.p.reduce((s,p)=>s+p[1],0)/b.p.length
    if(!bazaarAt(x,z)||!['yes','retail','market','commercial','kiosk'].includes(b.type))continue
    const style=buildingStyle(b)
    if(style.levels>1&&style.domesticBalconies)missed.push(b.id)
  }
  assert.deepEqual(missed,[])
})

test('market halls keep trade doors, footprint access and finite walls at all distances',()=>{
  const shops:string[]=[]
  let total=0
  for(const id of marketHalls.keys()){
    const b=world.city.buildings.find(b=>b.id===id)!
    const style=buildingStyle(b)
    assert.ok(!style.domesticBalconies,String(id))
    for(const lod of [0,1,2] as const){
      const group=buildBuildings([b],world.height,lod,world.doors)
      const doors:Doorway[]=group.userData.doors??[]
      total+=doors.length
      for(const d of doors){
        assert.equal(lod,0)
        if(d.kind==='shop')shops.push(d.name!)
        for(const r of [.4,.6,.8,1,1.2])assert.ok(!world.wall(d.x+d.nx*r,d.z+d.nz*r,.32),[id,d.x,d.z,r].join(' '))
      }
      let high=-Infinity
      const profiles=new Set<number>()
      group.traverse(o=>{
        if(!('geometry' in o))return
        const sheet=o.geometry.getAttribute('sheetProfile')
        if(sheet)for(let i=0;i<sheet.count;i++)profiles.add(Math.sign(sheet.getZ(i)))
        const pos=o.geometry.getAttribute('position')
        for(let i=0;i<pos.count;i++)high=Math.max(high,pos.getY(i))
        o.geometry.dispose()
      })
      if(!lod&&id===353742189){
        assert.ok(profiles.has(-1),'horizontal shutter slats')
        assert.ok(profiles.has(1),'vertical metal cladding')
      }
      assert.ok(Number.isFinite(high),String(id))
    }
  }
  assert.equal(total,78)
  assert.equal(shops.length,2)
  for(const [id,n] of [[353744468,1],[353744482,1],[418518345,1],[353744524,1],[353742189,3],[motorHall,2],[513552281,1]]){
    assert.equal(buildingStyle(world.city.buildings.find(b=>b.id===id)!).levels,n,String(id))
  }
})

test('the opening below the upper windows on Brianska is clear and its piers are solid',()=>{
  const b=world.city.buildings.find(b=>b.id===motorHall)!
  const [[x,z],,,[a,c]]=b.p,w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  const {depth,head}=portal(b,world.height)
  // Sweep the rear threshold at millimetre resolution with a car probe.
  for(let mm=-12;mm<=12;mm++){
    const t=depth+.93+mm/1000
    assert.ok(!world.wall(x+u*centre+v*t,z+v*centre-u*t,.93,undefined,true))
  }
  for(let i=-2;i<=depth+2;i+=.25){
    const px=x+u*centre+v*i,pz=z+v*centre-u*i
    for(const r of [.34,1.05])assert.ok(!world.wall(px,pz,r,undefined,true),String(i))
    if(i<1||i>depth-1)continue
    for(const s of [-half,half])assert.ok(world.wall(px+s*u,pz+s*v,.32,undefined,true))
    assert.ok(world.wall(px,pz,.32,head+.5))
  }
})
