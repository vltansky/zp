import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3,type BufferGeometry,type Mesh} from 'three'
import {wind,windYaw} from '../src/breeze.ts'
import {importSource} from './mount.mjs'
import type {Building,City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const {buildBuildings,boatShape,flagGeometry,flyFlag,Face,batches,World}=await importSource(`
  export {buildBuildings} from './src/buildings.ts'
  export {boatShape} from './src/boatModel.ts'
  export {flagGeometry,flyFlag} from './src/flagCloth.ts'
  export {Face,batches} from './src/masonry.ts'
  export {World} from './src/geography.ts'`)
const world=new World(city),buildings:Building[]=world.city.buildings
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
