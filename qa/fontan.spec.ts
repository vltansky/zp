import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {AddressIndex,type AddressData} from '../src/addressSearch.ts'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {atlasPois} from '../src/atlasPois.ts'
import {inside} from '../src/planar.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {shopfronts} from '../src/storefronts.ts'
import {withFontan} from '../src/places/scenery/fontan.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {surveyWorld} from './surveyWorld.ts'

const id=109373489,label='Кафе «Фонтан»'
for(const [variant,{world:w}] of [['survey',surveyWorld],['packed',packedWorld]] as const){
  test('the August café and the hall share a single north frontage in '+variant,()=>{
    assert.equal(withFontan(w.city),w.city)
    const b=w.city.buildings.find(b=>b.id===id)!
    assert.equal(b.name,label)
    const fronts=shopfronts.get(b)!
    assert.equal([...fronts.values()].flat().length,1)
    const shop=fronts.get(b.p[2])![0]
    assert.equal(shop.name,label)
    assert.equal('node' in shop.source&&shop.source.node,2394364488)
    const [pin]=atlasPois(w).filter(p=>p.id==='n2394364488')
    assert.equal(pin.label,label)
    assert.ok(Math.hypot(pin.p[0]+5563,pin.p[1]-3834.7)<.2)
    assert.ok(w.city.items.some(i=>i.type==='fountain'&&Math.hypot(i.p[0]+5547.77,i.p[1]-3839.29)<.1))
    assert.ok(!w.wall(-5526,3856,.32,undefined,true))
  })

  test('walk under the west canopy between wall and kiosk in '+variant,()=>{
    const b=w.city.buildings.find(b=>b.id===id)!
    const passage=w.rooms.get(b)!
    for(let d=-3;d<=10;d+=.2){
      const x=-5575.23+.126*d,z=3836.38+.992*d
      assert.ok(!w.wall(x,z,.32,undefined,true))
      if(d<.5||d>5.5)continue
      assert.ok(w.wall(x,z,1.1,undefined,true))
      for(const offset of [-1.6,1.6])assert.ok(w.wall(x+.992*offset,z-.126*offset,.32,undefined,true))
      const clearance=passage.ceiling(x,z)!-w.height(x,z)
      assert.ok(clearance>2.5&&clearance<3.1)
    }
  })
}

test('the three entrances, six roof letters and glazed door leaves remain aligned at all distances',()=>{
  const {world:w}=packedWorld,b=w.city.buildings.find(b=>b.id===id)!
  const roof=roofTop(w,b)
  assert.equal(roof.style.levels,1)
  assert.equal(roofDeck(b,roof),roof.eaves)
  const entrances=[[-5560.86,3834.09,-.183,-.983],[-5540.45,3857.73,.972,.237],[-5541.20,3851.39,.930,-.368]]
  const aprons=w.city.areas.filter(a=>a.use==='forecourt'&&[ -id,-2394364488 ].includes(a.id!))
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],w.height,lod)
    const glass:number[][]=[],letters:number[][]=[]
    let peak=-Infinity
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position'),uv=o.geometry.getAttribute('uv')
      for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
      for(let k=0;uv&&k+3<p.count;k+=4){
        const centre=[(p.getX(k)+p.getX(k+2))/2,(p.getZ(k)+p.getZ(k+2))/2]
        const width=uv.getX(k+1)-uv.getX(k)
        if(Math.abs(width-.245)<.001&&Math.abs(uv.getY(k+2)-uv.getY(k)-.245)<.001)glass.push(centre)
        if(Math.abs(width-.0605)<.0001&&p.getY(k)>roof.eaves)letters.push(centre)
      }
      o.geometry.dispose()
    })
    assert.ok(peak>roof.eaves+.9&&peak<=roof.top)
    assert.equal(letters.length,6)
    assert.ok(letters.every(([x,z])=>Math.hypot(x+5561,z-3834)<1.55))
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:3)
    assert.equal(doors.filter(d=>d.name===label).length,lod?0:1)
    for(const [x,z,nx,nz] of entrances){
      const leaves=glass.filter(([X,Z])=>Math.hypot(X-x,Z-z)<.53)
      assert.equal(leaves.length,2)
      const sides=leaves.map(([X,Z])=>(X-x)*nz-(Z-z)*nx)
      assert.ok(Math.min(...sides)<-.3&&Math.max(...sides)>.3)
      if(lod)continue
      assert.ok(doors.some(d=>Math.hypot(d.x-x,d.z-z)<.02&&d.nx*nx+d.nz*nz>.99))
      assert.ok(w.wall(x-nx,z-nz,.32,undefined,true))
      for(let t=.5;t<=4;t+=.25){
        const X=x+t*nx,Z=z+t*nz
        assert.ok(!w.wall(X,Z,.32,undefined,true))
        assert.ok(aprons.some(a=>inside(X,Z,a.p)))
      }
    }
  }
})

test('the old club and the successor lead to the period café door',()=>{
  const {world:w}=packedWorld
  const data:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const index=new AddressIndex(data,w.city.places)
  for(const term of ['Фонтан','Fontan','Лас-Вегас','Стейк хаус Art']){
    const hit=index.search(term)[0]
    assert.equal(hit.label,label)
    assert.deepEqual(hit.target,[-5561,3834])
    for(const drive of [false,true]){
      const spot=arrivalSpot(w,hit.target,drive)!
      assert.ok(Math.hypot(spot.x+5561,spot.z-3834)<(drive?35:9))
    }
  }
})
