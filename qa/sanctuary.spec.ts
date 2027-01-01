import assert from 'node:assert/strict'
import {test} from 'node:test'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {inArea} from '../src/geography.ts'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

test('the sanctuary faces west, with two towers and a central dome below the flight limit',async()=>{
  const {world:w}=surveyWorld
  const church=w.city.buildings.find(b=>b.id===283632961)!
  const {sample}=await importSource(`
    import {buildBuildings} from './src/buildings.ts'
    export function sample(b,height,lod){
      const g=buildBuildings([b],height,lod)
      const high=[]
      g.updateMatrixWorld(true)
      g.traverse(o=>{
        const a=o.geometry?.attributes.position
        if(!a)return
        for(let i=0;i<a.count;i++)if(a.getY(i)>height(2106,539)+22)high.push([a.getX(i),a.getY(i),a.getZ(i)])
        o.geometry.dispose()
      })
      return {doors:g.userData.doors??[],high}
    }`)
  const roof=roofTop(w,church)
  assert.equal(roofDeck(church,roof),undefined)
  const walk=w.city.areas.filter(a=>a.id===-church.id)
  assert.equal(walk.length,1)
  for(const lod of [0,1,2]){
    const {doors,high}=sample(church,w.height,lod)
    const tips=new Set<string>()
    for(const [x,y,z] of high){
      assert.ok(y<=roof.top)
      tips.add(x>2115?'dome':z>539?'right':'left')
    }
    assert.deepEqual(tips,new Set(['left','right','dome']))
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const [{x,z,nx,nz,kind}]=doors
    assert.equal(kind,'door')
    assert.ok(nx<-.9&&nz<-.25&&w.wall(x-nx,z-nz,.2))
    const seats=parkWalks(w,w.near(x,z)).filter(o=>o.kind==='seat')
    for(let d=.5;d<12;d+=.5){
      const u=x+nx*d,v=z+nz*d
      assert.ok(seats.every(o=>Math.hypot(o.x-u,o.z-v)>2))
      assert.ok(inArea(u,v,walk[0])&&!w.wall(u,v,.3))
    }
  }
})
