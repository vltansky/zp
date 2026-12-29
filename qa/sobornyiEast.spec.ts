import test from 'node:test'
import {finish} from '../src/startupWork.ts'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import type {World} from '../src/geography.ts'
import {walls} from '../src/storefronts.ts'
import {theatreSection} from '../src/aprilPlan.ts'
import {dumkaRailDepth} from '../src/dumkaTerraces.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {Player} from '../src/motion.ts'
import type {Building,City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
// The portal rows belong to WeakMaps built by World. Loading only the
// renderer through esbuild would give it a second, always empty registry.
const compiled=await build({stdin:{
  contents:"export {World} from './src/geography.ts'; export {buildBuildings} from './src/buildings.ts'; export {packBuildings,unpackBuildings} from './src/buildingBuffers.ts'",
  resolveDir:process.cwd()
},bundle:true,write:false,format:'esm',platform:'node',
  loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {World:GameWorld,buildBuildings,packBuildings,unpackBuildings}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'))

const world:World=new GameWorld(city)
const height=(x:number,z:number)=>world.height(x,z)
const blocks=world.city.buildings.filter(b=>['171','208','210','212'].includes(b.number??'')&&
  b.p.some(([x,z])=>Math.hypot(x-282,z+318)<219))

test('the four blocks at the eastern side of the square retain their original street edges',()=>{
  const all=city.buildings.filter(b=>['171','208','210','212'].includes(b.number??''))
  assert.deepEqual(all.filter(b=>!blocks.some(v=>v.id===b.id)).map(b=>b.id).sort(),[60905958,163420712,964783674,1331760801,1347852125,300747994].sort())
  assert.deepEqual(blocks.map(b=>b.id).sort(),[92417267,680080215,87150243,49046997].sort())
  for(const b of blocks){
    const indices=walls(b).map(w=>b.p.indexOf(w.a))
    assert.equal(indices.length,b.p.length)
    if(b.number==='212'){
      const streets=indices.filter(i=>theatreSection(b,i,height))
      assert.deepEqual(streets.sort((a,b)=>a-b),[0,1,11,12,13,14,15])
    }
  }
})

type Mesh={isMesh?:boolean;material:{name:string};geometry:{attributes:{position:{array:Float32Array}}}}
function rendered(b:Building,lod:number){
  const group=buildBuildings([b],height,lod,world.doors)
  const data=new Map<string,Float32Array[]>()
  group.traverse((m:Mesh)=>{
    if(!m.isMesh)return
    const {name}=m.material,vertices=m.geometry.attributes.position.array
    assert.ok(vertices.every(Number.isFinite))
    if(!data.has(name))data.set(name,[])
    data.get(name)!.push(vertices)
  })
  const has=(edge:number,key:string,query:(x:number,y:number,d:number)=>boolean)=>{
    const {a,end,length}=walls(b).find(w=>w.a===b.p[edge])!
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    for(const p of data.get(key)??[])for(let i=0;i<p.length;i+=3){
      const x=p[i]-a[0],z=p[i+2]-a[1],along=x*u+z*v
      if(along>0&&along<length&&query(along,p[i+1],z*u-x*v))return true
    }
    return false
  }
  return {has,data}
}

for(const b of blocks)for(const lod of [0,1,2])test('street elevation '+b.number+' at detail '+lod,()=>{
  const {has,data}=rendered(b,lod)
  const base=b.p.reduce((v,p)=>v+height(...p),0)/b.p.length
  if(b.number==='171'){
    assert.equal(data.get('clock hands')?.length,1,'one dial on the three-pass arch')
    for(const edge of [5,9])assert.ok(has(edge,'plain',(_,y,d)=>d< -5&&d> -10&&y>base+21.2),'pitched clock roof '+edge)
  }
  if(b.number==='212'){
    const west=theatreSection(b,0,height)!
    const w=Math.hypot(b.p[15][0]-b.p[0][0],b.p[15][1]-b.p[0][1])
    for(const [i,x] of west.gables.entries())assert.ok(Math.abs(x/w-(2*i+1)/6)<.009,'gable axis '+i)
    for(const edge of [0,12]){
      const {top}=theatreSection(b,edge,height)!
      assert.ok(has(edge,'plain',(_,y,d)=>d< -5&&d> -10&&y>top+2.29),'roof of wing '+edge)
    }
    assert.ok(has(14,'sign',(_,y,d)=>d>.82&&y>base+3),'Dumka sign in front of the portal stonework')
    assert.ok(has(14,'plain',(_,y,d)=>Math.abs(d-dumkaRailDepth-.18)<.02&&y>base+2.1&&y<base+3.4),'continuous terrace canopy')
    assert.ok(has(14,'plain',(_,y,d)=>Math.abs(d-dumkaRailDepth)<.02&&y>base+.3&&y<base+1.3),'terrace frontage below canopy')
    assert.ok(has(1,'sign',(_,y,d)=>d>.2&&y>base+5),'Timberland on the gabled end')
  }
  if(b.number==='208'){
    assert.ok(has(1,'sign',(_,y,d)=>d>.65&&y>base+4),'cafe above the stair landing')
    assert.ok(has(1,'plain',(_,y,d)=>d>2.5&&y>base+4),'awning over the terrace')
    assert.ok(has(0,'glass',(_,y,d)=>d>.065&&d<.42&&y>base+.3&&y<base+3.25),'arched storefronts facing Sobornyi')
    assert.ok(has(1,'glass',(_,y,d)=>d>.4&&y>base+12),'projecting bay overlooking the stair')
  }
  if(b.number==='210'){
    const roof=base+5*3.05+.66
    assert.ok(has(0,'plain',(_,y,d)=>d>.14&&y>roof-.21),'street cornice behind the steps')
    assert.ok(has(0,'plain',(_,y,d)=>d>.53&&y>base+6&&y<base+16),'uncovered balconies')
  }
})

test('pedestrian approaches stay clear at the base of both rising wings',()=>{
  const player=new Player(world)
  player.obstacle=buildLandmarkObstacles(world.city)
  for(const [n,e,x] of [['212',1,6.5],['208',0,15.8]] as const){
    const b=blocks.find(v=>v.number===n)!
    const {a,end,length}=walls(b).find(w=>w.a===b.p[e])!
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    const local=(d:number):Point=>[a[0]+u*x-v*d,a[1]+v*x+u*d]
    for(let d=.55;d<=2.96;d+=.108)assert.ok(player.free(...local(d),false),n+' '+d)
    assert.ok(world.wall(...local(0),.15))
  }
})


test('the clock anchor and the hour material survive worker transfer',()=>{
  const tower=blocks.find(b=>b.number==='171')!
  const transfer:Transferable[]=[]
  const packed=packBuildings(world,{buildings:[tower]},1,transfer)
  const scene=finish(unpackBuildings(structuredClone(packed,{transfer})))
  const hands:number[][]=[]
  scene.traverse((mesh:Mesh&{position:{toArray:()=>number[]}})=>{
    if(mesh.isMesh&&mesh.material.name==='clock hands')hands.push(mesh.position.toArray())
  })
  assert.equal(hands.length,1)
  const [x,y,z]=hands[0]
  assert.ok(Math.hypot(x-240,z+293)<2)
  assert.ok(y-height(x,z)>19)
})

test('worker pages keep the clock hands in the main-thread child order',()=>{
  const tower=blocks.find(b=>b.number==='171')!
  const names=(group:{traverse:(f:(m:Mesh)=>void)=>void})=>{const list:string[]=[];group.traverse((m:Mesh)=>{if(m.isMesh)list.push(m.material.name)});return list}
  const local=buildBuildings([tower],world.height,1,world.doors,[],(x:number,z:number,r:number)=>world.wall(x,z,r))
  const transfer:Transferable[]=[]
  const packed=packBuildings(world,{buildings:[tower]},1,transfer)
  const steps=unpackBuildings(structuredClone(packed,{transfer}))
  let step=steps.next(),pauses=0
  while(!step.done){
    pauses++
    step=steps.next()
  }
  assert.ok(pauses>0)
  assert.equal(pauses,Math.floor((packed.parts.length-1)/4))
  assert.deepEqual(names(step.value),names(local))
})
