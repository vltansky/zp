import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Raycaster,Vector3} from 'three'
import {buildBuildings,player,world} from './passageGeometry.mjs'

// Surveyed centre of the central drive and direction of the street frontage.
const clock=world.city.buildings.find(b=>b.id===92417267)!
const at=(u:number,d:number):[number,number]=>[240.926-.77474*u+.63228*d,-292.565-.63228*u-.77474*d]

test('both shop thresholds and all three passages stay accessible at 171',()=>{
  for(const u of [-7.93,7.93])assert.ok(player.free(...at(u,1)))
  for(const u of [-4.18,0,4.18])for(let d=1;d>=-16;d-=.5)
    assert.ok(player.free(...at(u,d)),u+' at '+d)
})

for(const lod of [0,1,2])test('the two 2015 signs flank the clock portal without spanning any opening, LOD '+lod,()=>{
  const group=buildBuildings([clock],world.height,lod,world.doors)
  group.updateMatrixWorld(true)
  const ray=new Raycaster(),direction=new Vector3(-.63228,0,.77474).normalize()
  const y=Math.max(world.height(...at(0,0)),world.height(...at(0,-16)))+1.75
  function distance(u:number){
    const [x,z]=at(u,2)
    ray.set(new Vector3(x,y,z),direction)
    return ray.intersectObject(group,true)[0]?.distance??Infinity
  }
  for(const [u,half] of [[-7.93,1.07],[7.93,1.56]]){
    for(const dx of [-half+.05,0,half-.05]){
      const hit=distance(u+dx)
      assert.ok(hit>1.55&&hit<1.61,'missing sign at '+(u+dx)+' distance '+hit)
    }
    assert.ok(distance(u+half+.1)>1.7)
  }
  for(const u of [-4.18,0,4.18])assert.ok(distance(u)>4)
})
