import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,type BufferGeometry,type Mesh} from 'three'
import {wind,windYaw} from '../src/breeze.ts'
import {importSource} from './mount.mjs'
import type {Building,City} from '../src/types.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {surveyWorld} from './surveyWorld.ts'

const city:City=surveyWorld.city
const {buildBuildings,boatShape,flagGeometry,flyFlag,Face,batches,World}=await importSource(`
  export {buildBuildings} from './src/buildings.ts'
  export {boatShape} from './src/boatModel.ts'
  export {flagGeometry,flyFlag} from './src/flagCloth.ts'
  export {Face,batches} from './src/masonry.ts'
  export {World} from './src/geography.ts'`)
const world=surveyWorld.world,buildings:Building[]=world.city.buildings
const byId=new Map(buildings.map(b=>[b.id,b]))
type Seen={x:number;y:number;z:number;long:number;fly:[number,number]}
// One entry per hoist: consecutive quads share the packed length and seed.
function flagsOf(g:BufferGeometry){
  const {position:p,uv}=g.attributes,seen=new Map<string,Seen>()
  for(let k=0;k<p.count;k+=4){
    if(uv.getX(k)!==0)continue
    const x=p.getX(k),z=p.getZ(k),dx=p.getX(k+1)-x,dz=p.getZ(k+1)-z,l=Math.hypot(dx,dz)
    seen.set(`${uv.getY(k)},${Math.round(x)},${Math.round(z)}`,{x,y:p.getY(k),z,long:uv.getY(k)%16,fly:[dx/l,dz/l]})
  }
  return [...seen.values()]
}
const flying=(ids:number[],lod:0|1|2)=>{
  const group=buildBuildings(ids.map(id=>byId.get(id)!),world.height,lod,world.doors),found:Seen[]=[]
  group.traverse((o:unknown)=>{
    const m=o as Mesh
    if((m.material as {name?:string}|undefined)?.name!=='flag')return
    assert.equal(m.castShadow,false)
    found.push(...flagsOf(m.geometry))
  })
  return found
}

test('City Hall retains the rooftop flag and the pair beside the front steps at every detail level',()=>{
  const blocked=buildLandmarkObstacles(city)
  for(const lod of [0,1,2] as const){
    const flags=flying([52501583],lod).sort((a,b)=>a.y-b.y)
    assert.equal(flags.length,3)
    const [a,b,roof]=flags
    assert.ok(roof.y>a.y+10)
    assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-3.5)<.01)
    for(const f of [a,b]){
      assert.ok(blocked(f.x,f.z,.25))
    }
  }
})

test('every building with a flag flies it as waving cloth',()=>{
  for(const [name,id,free] of [['college',5674898,false],['palace',52501583,true],['sports school',312042888,true],['lyceum',118587605,false],['gymnasium',901653413,false]] as const){
    const flags=flying([id],0)
    assert.ok(flags.length>0,name)
    if(free)assert.ok(flags.some(f=>f.fly[0]*wind[0]+f.fly[1]*wind[1]>.999),name+' flies downwind')
  }
  // A page holds few buildings, so build the city in small groups too.
  const ids=buildings.map(b=>b.id),all:Seen[]=[]
  for(let i=0;i<ids.length;i+=200)all.push(...flying(ids.slice(i,i+200),1))
  if(process.env.FLAGS)console.log(JSON.stringify(all.map(f=>[f.x,f.y,f.z,f.long,...f.fly].map(v=>+v.toFixed(2)))))
  assert.ok(all.length>40,`${all.length} flags`)
})

test('a flag beside a wall runs along it or away from it, never into it',()=>{
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=batches(),f=new Face([0,0],[Math.cos(a)*9,Math.sin(a)*9],b)
    flyFlag(f,4,5,.3,1,.6,[1,2],0,{wall:true})
    const {positions}=b.flag
    for(let k=0;k<positions.length;k+=3){
      const out=-positions[k]*f.v+positions[k+2]*f.u
      assert.ok(out>.3-1e-9)
    }
  }
})

test('the municipal shield stays centred on the same sheet of cloth at both scales',()=>{
  for(const width of [2.1,4]){
    const {position:p,color,uv}=flagGeometry(width,width/1.5,'city',14).attributes
    let green=0
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(p.getX(i)-width*uv.getX(i))<1e-5)
      if(color.getY(i)>color.getX(i)){
        green++
        assert.ok(Math.abs(uv.getX(i)-.5)<.12)
      }
    }
    assert.ok(green>0)
  }
})

test('the regional flag carries gold arms over a blue ribbon on a single crimson sheet',()=>{
  const {position:p,color,uv}=flagGeometry(4.2,2.8,'region',14).attributes
  const gold:number[]=[],blue:number[]=[]
  let area=0
  for(let i=0;i<p.count;i+=4){
    const u=(uv.getX(i)+uv.getX(i+1))/2
    const height=p.getY(i+3)-p.getY(i)
    area+=height*(p.getX(i+1)-p.getX(i))
    const down=-(p.getY(i)+height/2+.07*4.2*uv.getX(i)**2)/2.8
    if(color.getY(i)>.25)gold.push(down)
    else if(color.getZ(i)>color.getX(i))blue.push(down)
    else continue
    assert.ok(Math.abs(u-.5)<.19)
  }
  assert.ok(Math.abs(area-4.2*2.8)<1e-4)
  assert.ok(gold.length>0&&blue.length>0&&Math.max(...gold)<Math.min(...blue))
})

test('cloth normals agree with the direction the shader waves in',()=>{
  const g=flagGeometry(2,1,[1,2]),{normal}=g.attributes
  for(let k=0;k<normal.count;k++)assert.ok(normal.getZ(k)>.999)
  // The shader takes "downwind" as up x normal: +x here.
  assert.ok(new Vector3(0,1,0).cross(new Vector3(0,0,1)).x===1)
  const turned=new Vector3(1,0,0).applyAxisAngle(new Vector3(0,1,0),windYaw)
  assert.ok(Math.hypot(turned.x-wind[0],turned.z-wind[1])<.01)
})

test('boats under way stream their flag aft',()=>{
  for(const kind of ['launch','barge'] as const){
    const g=boatShape(kind).flag
    g.computeBoundingBox()
    assert.ok(g.boundingBox!.max.x-g.boundingBox!.min.x>1&&g.boundingBox!.max.x<-13)
    assert.equal(boatShape(kind,true).flag,undefined)
  }
})
