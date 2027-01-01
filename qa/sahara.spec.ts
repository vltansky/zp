import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {AddressIndex,type AddressData} from '../src/addressSearch.ts'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {inside} from '../src/planar.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

const {world}=packedWorld
const club=world.city.buildings.find(b=>b.id===113199747)!

test('Сахара keeps both roofs and the corner pyramid at all distances',()=>{
  assert.equal(club.name,'Сахара')
  const roof=roofTop(world,club)
  assert.equal(roof.style.levels,2)
  assert.equal(roofDeck(club,roof),undefined)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([club],world.height,lod)
    let front=-Infinity,peak=-Infinity,wing=-Infinity
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
        if(x<4883&&z>7438)front=Math.max(front,y)
        if(x<4895&&z<7430)peak=Math.max(peak,y)
        if(x>4920)wing=Math.max(wing,y)
      }
      o.geometry.dispose()
    })
    assert.ok(front>24&&front<26&&peak-front>3&&wing>peak&&wing<=roof.top)
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:2)
    if(lod)continue
    assert.ok(doors.some(({nx,nz,x,z})=>nx<-.8&&nz<-.4&&Math.hypot(x-4879,z-7419)<1))
    for(const {x,z,nx,nz} of doors){
      assert.ok(world.wall(x-nx,z-nz,.32))
      const aprons=world.city.areas.filter(a=>a.use==='forecourt')
      for(let d=.5;d<=5;d+=.25){
        assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
        assert.ok(aprons.some(a=>inside(x+nx*d,z+nz*d,a.p)))
      }
    }
  }
})

test('the successor name finds the same 2016 club',()=>{
  const data:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const index=new AddressIndex(data,world.city.places)
  const mark=data.landmarks.find(m=>m[5]==='w113199747')!
  for(const name of ['Сахара','Sahara','Shark']){
    const hit=index.search(name)[0]
    assert.equal(hit.label,'Сахара')
    assert.deepEqual(hit.p,mark.slice(2,4))
    const spot=arrivalSpot(world,hit.target,false)!
    assert.ok(Math.hypot(spot.x-4879,spot.z-7419)<8)
  }
})
