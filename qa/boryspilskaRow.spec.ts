import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea,distSegSq} from '../src/planar.ts'
import {counter,east,end,middle,pawn,prostor,withBoryspilskaRow} from '../src/places/scenery/boryspilskaRow.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {nearStem} from '../src/stemClearance.ts'
import {shopfronts} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

const ids=[end,counter,middle,east,prostor,pawn]
for(const [name,{world:w}] of [['survey',surveyWorld],['packed',packedWorld]] as const){
  test('one continuous row with the same two shop interactions on Boryspilska in '+name,()=>{
    const {city}=w
    assert.equal(withBoryspilskaRow(city),city)
    const row=ids.map(id=>city.buildings.find(b=>b.id===id)!)
    assert.equal(city.buildings.filter(b=>ids.includes(b.id)).length,6)
    const apron=city.areas.find(a=>a.id===-1321608027)!
    const stop=city.items.find(i=>i.node===1321608027)!
    assert.ok(inArea(...stop.p,apron))
    for(const id of [534994031,304513210]){
      const road=city.roads.find(r=>r.id===id)!
      for(const [x,z] of apron.p)for(let i=1;i<road.p.length;i++)
        assert.ok(distSegSq(x,z,road.p[i-1],road.p[i])>(road.w/2)**2)
    }
    for(const [i,b] of row.entries()){
      const roof=roofTop(w,b)
      assert.equal(roof.style.levels,1)
      assert.equal(b.roof,'flat')
      assert.equal(roofDeck(b,roof),roof.eaves)
      const [a,c,d,e]=b.p
      if(i){
        assert.deepEqual(a,row[i-1].p[3])
        assert.deepEqual(c,row[i-1].p[2])
      }
      const shops=shopfronts.get(b)
      const count=Number([prostor,counter].includes(b.id))
      assert.equal([...shops?.values()??[]].flat().length,count)
      if(count)assert.equal(shops?.get(a)?.length,1)
      const [x,z]=a,dx=e[0]-x,dz=e[1]-z,length=Math.hypot(dx,dz),u=dx/length,v=dz/length
      for(let s=.2;s<length;s+=.25){
        const X=x+u*s,Z=z+v*s
        assert.ok(w.wall(X+v*.35,Z-u*.35,.32),String(b.id))
        for(const t of [.68,1.4]){
          const px=X-v*t,pz=Z+u*t
          assert.ok(inArea(px,pz,apron))
          assert.ok(!w.wall(px,pz,.32)&&!nearStem(w,px,pz,.62),String(b.id))
        }
      }
      assert.ok(w.wall((x+d[0])/2,(z+d[1])/2,.3))
    }
  })
}

test('doors stay on the pavement side and all six roofs match the street model',()=>{
  const {world:w}=packedWorld
  for(const id of ids)for(const lod of [0,1,2] as const){
    const b=w.city.buildings.find(b=>b.id===id)!
    const mesh=buildBuildings([b],w.height,lod)
    const glass:{x:number,z:number}[]=[]
    let peak=-Infinity
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let k=0;k<p.count;k++)peak=Math.max(peak,p.getY(k))
      const uv=o.geometry.getAttribute('uv')
      // The regular window atlas spans .245 UV units in each dimension.
      for(let k=0;uv&&k+3<p.count;k+=4){
        if(Math.abs(uv.getX(k+1)-uv.getX(k)-.245)>.001||Math.abs(uv.getY(k+2)-uv.getY(k)-.245)>.001)continue
        glass.push({x:(p.getX(k)+p.getX(k+2))/2,z:(p.getZ(k)+p.getZ(k+2))/2})
      }
      o.geometry.dispose()
    })
    assert.ok(Math.abs(peak-roofTop(w,b).eaves)<.02,String(id))
    if(id===prostor||id===counter)assert.equal(glass.length,id===prostor?6:4,id+' at LOD '+lod)
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,!lod&&[counter,prostor].includes(id)?1:0)
    for(const {x,z,nx,nz} of doors){
      assert.ok(nx<-.55&&nz>.8)
      // Both halves straddle the active entrance.
      const nearby=glass.filter(p=>Math.hypot(x-p.x,z-p.z)<.55)
      assert.equal(nearby.length,2)
      const offsets=nearby.map(p=>(p.x-x)*nz-(p.z-z)*nx)
      assert.ok(Math.min(...offsets)<-.3&&Math.max(...offsets)>.3)
      if(id===prostor)assert.ok(x>-4588)
      assert.ok(w.wall(x-nx,z-nz,.32))
      for(let d=.5;d<6;d+=.25)assert.ok(!w.wall(x+nx*d,z+nz*d,.32))
    }
  }
})
