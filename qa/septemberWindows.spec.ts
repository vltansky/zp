import assert from 'node:assert/strict'
import test from 'node:test'
import {Raycaster,Vector3} from 'three'
import {buildBuildings,player,world} from './passageGeometry.mjs'

// Frame, footprint, surveyed edge, door axis and samples inside printed
// window areas (metres along the facade, height, minimum and optional maximum relief from wall).
const views=[
  [15,214177913,0,5,37.68,[[39.2,1,.275],[46.3,1,.275]]],
  [40,279454653,0,7,58.09,[[59.31,1,.278]]],
  [46,1317965994,0,13,58.655,[[61.085,1.2,.274],[63.535,1.2,.274]]],
  [77,60905849,6,5,2.385,[[4.16,1.45,.349],[11.52,1.96,.354]]],
  [80,353755043,2,1,41.835,[[42.94,2.47,1.35,1.37],[43.42,1.69,.348],[46.12,1.1,.35],[56.23,1.26,.35],[58.29,1.23,.348]]],
  [81,1498754240,8,7,189.435,[[192.17,1.48,.447]]],
  [88,60905886,0,3,9.88,[[8.3,1.31,.388],[11.46,.69,.379],[9.88,2.79,.638,.68],[8.23,9.46,.506,.53]]],
  [117,428986870,0,5,34.785,[[41.12,1.5,.378]]],
  [192,430218954,2,1,21.335,[[26.44,1.1,.424]]],
  [194,163553690,24,23,6.74,[[6.74,8,.54,.56],[3.52,8,.49,.52]]]
] as const

for(const [frame,id,from,to,door,points] of views)test('September '+frame+' keeps the display visible and the approach clear',()=>{
  const b=world.city.buildings.find(b=>b.id===id)!
  const [x,z]=b.p[from],[a,c]=b.p[to],len=Math.hypot(a-x,c-z)
  const u=(a-x)/len,v=(c-z)/len
  const at=(s:number,d:number):[number,number]=>[x+s*u-d*v,z+s*v+d*u]
  assert.ok(player.free(...at(door,1.65)))
  for(const lod of [0,1,2]){
    const group=buildBuildings([b],world.height,lod,world.doors)
    group.updateMatrixWorld(true)
    const depth=(s:number,h:number)=>{
      const [px,pz]=at(s,2)
      const ray=new Raycaster(new Vector3(px,world.height(...at(s,0))+h,pz),new Vector3(v,0,-u))
      return 2-(ray.intersectObject(group,true)[0]?.distance??Infinity)
    }
    for(const [s,h,min,max=.5] of points){
      const d=depth(s,h)
      assert.ok(d>=min&&d<max,'LOD '+lod+' at '+s+' depth '+d)
    }
    assert.ok(depth(door,1.12)<(frame===88?.47:.35))
  }
})
