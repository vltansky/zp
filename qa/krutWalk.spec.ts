import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {distance,nearest,World} from '../src/geography.ts'
import {blockSidewalk,unlined} from '../src/paths.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {Player} from '../src/motion.ts'
import {streetPlan} from '../src/streetPlan.ts'
import {onPaving} from '../src/pavement.ts'
import type {City,Point} from '../src/types.ts'

const read=(name:string)=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const city:City=read('city')
city.signals=read('signals')
city.details=read('details')
// Use the source roads, before World adds its service lane. A new public
// block walk must join the checks even if the pedestrian graph drops it.
const roadIds=new Set([31960621,36577543])
const roads=city.roads.filter(r=>roadIds.has(r.id))
const world=new World(city)
const paths=roads.flatMap(r=>[-1,1].map(side=>({r,side,path:blockSidewalk(r,side)})))
const fixtures=buildLandmarkObstacles(city)

function samples(path:Point[],step:number,visit:(p:Point)=>void){
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],count=Math.ceil(distance(path[i-1],path[i])/step)
    for(let n=0;n<=count;n++)visit([x+(u-x)*n/count,z+(v-z)*n/count])
  }
}

test('public block sidewalks clear every wall, the square posts and the carriageway',()=>{
  assert.equal(roads.length,roadIds.size)
  assert.deepEqual(new Set(city.roads.filter(r=>unlined.has(r.id)&&r.w>5).map(r=>r.id)),roadIds)
  const player=new Player(world)
  player.obstacle=fixtures
  const blocked=new Set<string>()
  for(const {path,r,side} of paths)samples(path,.1,p=>{
    if(!player.free(...p))blocked.add([r.id,side,world.wall(...p,.32)?'wall':'fixture'].join('/'))
    const d=Math.min(...r.p.slice(1).map((q,i)=>distance(p,nearest(...p,r.p[i],q))))
    assert.ok(d>r.w/2+.32,'walk inside road '+p)
  })
  assert.deepEqual([...blocked],[])
})

test('generated signal and wire supports keep the block walk clear on both sides',()=>{
  const poles=new Map<string,Point>()
  for(const cell of world.cells.values()){
    for(const detail of cell.details)if(detail.kind==='signal')poles.set(detail.id,detail.p[0])
    for(const e of cell.edges)for(const span of e.wires??[])for(const {x,z} of span.poles){
      poles.set('wire/'+e.r.id+'/'+x+'/'+z,[x,z])
    }
  }
  assert.ok(poles.size>2000)
  const blocked=new Set<string>()
  for(const [id,p] of poles)for(const {path} of paths){
    if(path.some((v,i)=>i>0&&distance(p,nearest(...p,path[i-1],v))<.55))blocked.add(id)
  }
  assert.deepEqual([...blocked],[])
})

test('tree placement receives the paved block walks, including both sides of each tile seam',()=>{
  for(const lod of [0,1,2]){
    const plans=new Map<ReturnType<World['near']>,ReturnType<typeof streetPlan>>()
    for(const {path} of paths)samples(path,.5,p=>{
      const cell=world.near(...p)
      if(!plans.has(cell))plans.set(cell,streetPlan(world,cell,lod))
      assert.ok(onPaving(plans.get(cell)!.walks,...p),'unprotected sidewalk '+p+' at LOD '+lod)
    })
  }
})

test('secondary roadside crowns leave room for the player and the rendered trunk',()=>{
  const trees:[number,number,number,number,number][]=read('vergeCrowns')
  const hits:Point[]=[]
  for(const [x,z,h] of trees)for(const {path} of paths){
    // avenueStreet draws these directly, bypassing the ordinary canopy mask.
    if(path.some((q,i)=>i>0&&distance([x,z],nearest(x,z,path[i-1],q))<.32+.014*h))hits.push([x,z])
  }
  assert.deepEqual(hits,[])
})
