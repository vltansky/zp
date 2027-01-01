import assert from 'node:assert/strict'
import {test} from 'node:test'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {importSource} from './mount.mjs'
import {inArea} from '../src/geography.ts'
import {surveyWorld} from './surveyWorld.ts'

test('the 2016 fire hall has a low closed frontage and a separate high roof at every LOD',async()=>{
  const {world:w}=surveyWorld
  const hall=w.city.buildings.find(b=>b.id===303929126)!
  assert.equal(hall.amenity,'fire_station')
  const roof=roofTop(w,hall)
  assert.equal(roof.style.levels,4)
  assert.equal(roofDeck(hall,roof),undefined)
  const {buildBuildings,Raycaster,Vector3}=await importSource(`
    export {buildBuildings} from './src/buildings.ts'
    export {Raycaster,Vector3} from 'three'`)
  for(const lod of [0,1,2]){
    const g=buildBuildings([hall],w.height,lod,w.doors)
    g.updateMatrixWorld(true)
    assert.equal(g.userData.doors?.length??0,0)
    const height=(i:number,j:number)=>{
      const [x,z]=hall.p[i],[u,v]=hall.p[j]
      const ray=new Raycaster(new Vector3((x+u)/2,roof.top+10,(z+v)/2),new Vector3(0,-1,0))
      return ray.intersectObject(g,true)[0].point.y
    }
    assert.ok(Math.abs(height(4,6)-roof.eaves)<.02)
    assert.ok(height(0,10)<roof.eaves-6)
    g.traverse((o:{geometry?:{dispose():void}})=>o.geometry?.dispose())
  }
  const aprons=w.city.areas.filter(a=>a.id===-hall.id)
  assert.equal(aprons.length,1)
  assert.equal(aprons[0].surface,'asphalt')
  const [x,z]=hall.p[0],[u,v]=hall.p[11],d=Math.hypot(u-x,v-z)
  for(const at of [19.6,25.1,30.6,36.1]){
    const px=x+(u-x)*at/d,pz=z+(v-z)*at/d
    assert.ok(w.wall(px,pz,.25))
    for(const step of [1,8,16,24,33]){
      const a=px-(v-z)*step/d,b=pz+(u-x)*step/d
      assert.ok(inArea(a,b,aprons[0])&&!w.wall(a,b,.35))
    }
  }
})
