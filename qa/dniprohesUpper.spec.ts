import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {build} from 'esbuild'
import * as T from 'three'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {spillwaySections,spillwayWay} from '../src/dniproHesPlan.ts'

const bundle=await build({stdin:{contents:"export {dniproHes} from './src/dniproHes.ts'",resolveDir:process.cwd()},
  bundle:true,write:false,platform:'node',format:'esm',loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
// Shared street materials initialise canvas textures on import. The ray tests
// only sample geometry, so no raster context is needed.
const pixels=(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)})
const ctx=new Proxy({createImageData:pixels,getImageData:(_x:number,_y:number,w:number,h:number)=>pixels(w,h)},
  {get:(target,key)=>Reflect.get(target,key)??(()=>({addColorStop(){}}))})
const createElement=()=>({getContext:()=>ctx,addEventListener(){},removeEventListener(){},style:{}})
Object.assign(globalThis,{document:{createElement,createElementNS:createElement},Image:class TestImage{async decode(){}}})
const {dniproHes}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const run=world.damCrossings.get(spillwayWay)!
const scene=new T.Scene(),show=dniproHes(world,scene)
const [x,,z]=run.pos(run.length/2,0)
show(x,z,1)
scene.updateMatrixWorld(true)

test('all 47 bays carry the upper service bridge clear of both public sidewalks',()=>{
  const tier=scene.getObjectByName('DniproHES service bridge')!
  assert.ok(tier)
  const bays=spillwaySections(run)
  const ray=new T.Raycaster()
  const fromAbove=(s:number,t:number)=>{
    const [x,y,z]=run.pos(s,t,35)
    ray.set(new T.Vector3(x,y,z),new T.Vector3(0,-1,0))
    return ray.intersectObject(tier,true)
  }
  for(let i=1;i<bays.length;i++){
    const s=(bays[i-1].s+bays[i].s)/2
    const hit=fromAbove(s,run.profile.half+3.2)[0]
    assert.ok(hit&&hit.point.y>run.top(s)+5.5,`missing upper span ${i}`)
    for(const side of [-1,1])assert.equal(fromAbove(s,side*(run.profile.half-.34)).length,0)
  }
})

test('both cranes and the upper bridge remain in the landmark at distance and all quality levels',()=>{
  const tier=scene.getObjectByName('DniproHES service bridge')!
  assert.ok(tier)
  const instance=new T.Matrix4(),p=new T.Vector3(),cranes=new Set<number>()
  tier.traverse(o=>{
    if(!(o as T.InstancedMesh).isInstancedMesh)return
    const mesh=o as T.InstancedMesh
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,instance)
      p.setFromMatrixPosition(instance)
      const {s}=run.locate(p.x,p.z)
      if(p.y>run.top(s)+17)cranes.add(s<run.length/2?0:1)
    }
  })
  assert.equal(cranes.size,2)
  const [x,,z]=run.pos(420,-950)
  for(const q of [0,1,2]){
    show(x,z,q)
    assert.ok(tier.visible&&tier.parent?.visible)
  }
})
