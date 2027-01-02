import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import {surveyedHome} from '../src/surveyedHome.ts'
import {lotBeds,lotBlocked,lots} from '../src/lotFence.ts'
import type {Cell} from '../src/geography.ts'
import type {Building,City,Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const city:City=packedWorld.city
const homes=city.buildings.filter(b=>surveyedHome(b.id))
const {World,buildBuildings,random,decodeCrowns,yardStem}=await importSource(`
  export {World,random} from './src/geography.ts'
  export {decodeCrowns} from './src/treeSurvey.ts'
  export {yardStem} from './src/crownPlacement.ts'
  export {buildBuildings} from './src/buildings.ts'`)
// World consumes the payload, so the bare map gets its own copy.
const bare:City=structuredClone(city)
bare.buildings=bare.buildings.filter(b=>!surveyedHome(b.id))
bare.lots=[]
const places=city.places.map(p=>p.p),stops=city.items.filter(i=>['bus_stop','crossing','bench','monument'].includes(i.type)).map(i=>i.p)
const roads=city.roads.map(r=>({p:r.p,foot:/foot|path|step|pedestrian|cycle|track/.test(r.type)}))
const world=packedWorld.world,before=new World(bare)

test('surveyed roofs keep only the keys the district split can stream',()=>{
  assert.equal(new Set(homes.map(b=>b.id)).size,homes.length)
  const rows:number[][]=JSON.parse(readFileSync('data/homeSurvey.json','utf8'))
  assert.equal(rows.length,52654)
  assert.equal(homes.length,rows.length)
  assert.ok(!rows.some(([id])=>id===25503),'Dubovyi Hai amusement plaza was open, not a shed')
  assert.ok(rows.every(r=>r[1]<=2&&r.length>=10&&r.length%2===0))
  assert.ok(homes.every(b=>b.p.every(p=>p.every(Number.isFinite))))
})

test('homes and yard fences leave roads, walks, stops and named places as they were',()=>{
  const newly=(points:Point[],r:number)=>points.filter(([x,z])=>world.wall(x,z,r)&&!before.wall(x,z,r))
  assert.deepEqual(newly(places,.4),[])
  assert.deepEqual(newly(stops,.35),[])
  for(const foot of [false,true]){
    const line:Point[]=[]
    for(const r of roads)if(r.foot===foot)for(let i=1;i<r.p.length;i++){
      const [a,b]=[r.p[i-1],r.p[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6)
      for(let k=0;k<n;k++)line.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])
    }
    assert.deepEqual(newly(line,foot?.35:1.05),[])
  }
})

test('a fence span near a seam stops a body on both pages',()=>{
  let spans=0,beds=0,tight=0,open=0,crossed=0
  for(const cell of world.cells.values() as Iterable<Cell>){
    for(const {x,z,u,v,style,gate,wicket,solid:[[a,b,c,d]]} of lots(cell)){
      const p:Point=[(x+u)/2,(z+v)/2]
      const q:Point=[(a+c)/2,(b+d)/2]
      assert.ok(style<16&&lotBlocked(world.near(...q),...q,.3))
      if(gate&&wicket){
        const at=(t:number):Point=>[x+(u-x)*t,z+(v-z)*t],door=at((wicket[0]+wicket[1])/2)
        // The car gate is shut. A person passes the wicket and a car does not.
        if(world.near(...door)===cell&&!lotBlocked(cell,...door,.3))open++
        else if(world.near(...door)===cell)crossed++
        assert.ok(lotBlocked(world.near(...door),...door,.8))
      }
      if(world.near(...p)===cell)spans++
    }
    for(const {x,z} of lotBeds(cell,random)){beds++;tight+=+lotBlocked(cell,x,z,.3)}
  }
  const rows:number[][]=JSON.parse(readFileSync('data/homeFences.json','utf8'))
  assert.equal(spans,rows.length)
  // At a corner a neighbour's fence may cross; frontPlants.ts skips those.
  assert.ok(open>15000&&crossed<open*.01,`${open} open, ${crossed} crossed`)
  assert.ok(beds>4000&&tight<beds*.05,`${tight} of ${beds}`)
})

test('private homes are one storey with several roofs and finishes, finite at each LOD',()=>{
  const sample:Building[]=homes.filter((b,i)=>i%60===0)
  const houses=sample.filter(b=>b.type==='house').map(buildingStyle)
  // The rest are intricate plans, drawn as the later two-storey mansions.
  assert.ok(houses.filter(s=>s.levels===1).length>houses.length*.92)
  assert.ok(new Set(houses.map(s=>s.tint)).size>=10)
  for(const lod of [0,1,2])for(let i=0;i<sample.length;i+=40){
    const group=buildBuildings(sample.slice(i,i+40),world.height,lod,world.doors,[],()=>false)
    assert.ok(group.children.length)
    for(const mesh of group.children)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  }
})

test('most measured yard trees keep a trunk beside the new homes, never inside one',()=>{
  let near=0,kept=0
  const blocked=(w:typeof world,x:number,z:number,r:number)=>w.wall(x,z,r,undefined,false,undefined,false)
  for(const c of world.cells.values() as Iterable<Cell>)if(c.crowns)for(const [x,z,h] of decodeCrowns(c.i,c.j,c.crowns)){
    if(blocked(before,x,z,h*.22)||!blocked(world,x,z,h*.22))continue
    near++
    const stem=yardStem(world,c,x,z,h)
    if(!stem)continue
    kept++
    assert.ok(!blocked(world,...stem as Point,.8)&&Math.hypot(stem[0]-x,stem[1]-z)<=4.5)
  }
  assert.ok(near>2000&&kept>near*.8,`${kept} of ${near}`)
})
