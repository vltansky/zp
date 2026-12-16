import type {PorchLamp} from '../src/porchLights.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {City} from '../src/types.ts'
import type {Face,Vertex} from '../src/masonry.ts'
import {slabEntries} from '../src/slab.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const p=city.buildings.find(b=>b.id===164372305)!.p
const base=p.reduce((total,point)=>total+world.height(...point),0)/p.length

// Measure the emitted panels in façade coordinates without a DOM or WebGL context.
function facade(from:number,to:number,lod:0|1){
  const [x,z]=p[from],dx=p[to][0]-x,dz=p[to][1]-z,length=Math.hypot(dx,dz)
  const u=dx/length,v=dz/length
  const glass:Vertex[]=[]
  const frosted:Vertex[]=[]
  const panes:Vertex[]=[]
  const paint={quad(){}}
  const porches:PorchLamp[]=[]
  const solids:number[][]=[]
  const wall={
    x,z,u,v,length,batches:{plain:{porches},glass:{quad(){}},paint},
    vertex(batch:unknown,point:Vertex){
      if(batch===paint)frosted.push(point)
      else glass.push(point)
      panes.push(point)
    },
    box(...part:number[]){solids.push(part)},
    panel(){},patina(){},poly(){}
  } as unknown as Face
  const entries=slabEntries(wall,base,2.95,world.height,lod)
  return {entries,porches,glass,frosted,panes,solids,x,z,u,v}
}

test('4A has three entrances facing the northwest approaches at both detail levels',()=>{
  const points=[[-41.454,-159.9775],[-50.9132,-148.2815],[-60.668,-136.22]]
  for(const lod of [0,1] as const){
    const {entries,x,z,u,v,solids}=facade(1,0,lod)
    assert.equal(entries.length,3)
    for(const [i,at] of entries.entries()){
      assert.ok(Math.hypot(x+u*at-points[i][0],z+v*at-points[i][1])<.001)
      const grade=world.height(x+u*at,z+v*at)
      const boxes=solids.filter(([cx])=>Math.abs(cx-at)<1.5)
      assert.ok(boxes.some(([,y,w,h])=>y<=grade+.01&&y>grade-.25&&w>1.5&&h>2),'threshold sits at local grade')
      assert.ok(boxes.some(([,y,w,,d])=>d>.7&&w>2&&y-grade>2.37),'free-standing canopy without posts')
      assert.ok(!boxes.some(([,y,,,d])=>d>.32&&y<grade+2.16),'nothing protrudes into the approach')
    }
    for(const [a,b] of [[3,2],[2,1],[0,3]])assert.deepEqual(facade(a,b,lod).entries,[])
  }
})

test('frosted stairwell panes use diffuse glazing above the clear entrance transoms',()=>{
  for(const lod of [0,1] as const){
    const {glass,frosted}=facade(1,0,lod)
    assert.equal(glass.length,3*3*4)
    assert.equal(frosted.length,3*4*6*4)
    assert.ok(glass.every(([,y])=>y<base+2.83))
    assert.ok(frosted.every(([,y])=>y>base+2.83))
  }
})

test('the stair glass is split in two columns and three rows above every transom',()=>{
  const {entries,panes}=facade(1,0,0)
  assert.equal(panes.length,3*(4*6+3)*4)
  for(const at of entries){
    const atEntry=panes.filter(([x],i)=>i%4===0&&Math.abs(x-at)<1.09)
    assert.equal(atEntry.filter(([,y])=>y<base+2.83).length,3)
    for(let floor=0;floor<4;floor++){
      const group=atEntry.filter(([,y])=>Math.floor((y-base-2.83)/2.95)===floor)
      assert.equal(group.length,6)
      assert.equal(new Set(group.map(p=>p[0])).size,2)
      assert.equal(new Set(group.map(p=>p[1])).size,3)
    }
  }
})

test('walking each 4A approach stops at the wall and permits stepping back onto the path',()=>{
  const {entries,x,z,u,v}=facade(1,0,0)
  for(const at of entries){
    const a=x+at*u,b=z+at*v
    const player=new Player(world)
    player.place({...city.places[0],p:[a-6*v,b+6*u],target:[a,b]})
    for(let i=0;i<240;i++)player.tick(1/60,1,0,false,false,false)
    const stop=Math.hypot(player.x-a,player.z-b)
    assert.ok(stop>=.32&&stop<.42,'wall clearance')
    assert.ok(Math.abs(player.y-world.height(player.x,player.z))<.02)
    for(let i=0;i<140;i++)player.tick(1/60,-1,0,false,false,false)
    assert.ok(Math.hypot(player.x-a,player.z-b)>4)
  }
})

test('4A mounts one shade to the left of each near entrance and none in the coarse shell',()=>{
  const {entries,porches,x,z,u,v}=facade(1,0,0)
  assert.equal(porches.length,3)
  for(const [i,p] of porches.entries()){
    assert.equal(p.kind,'round')
    assert.ok(Math.abs((p.x-x)*u+(p.z-z)*v-entries[i]+1.286)<.001)
    assert.ok(Math.abs((p.z-z)*u-(p.x-x)*v-.152)<.001)
  }
  assert.deepEqual(facade(1,0,1).porches,[])
})
