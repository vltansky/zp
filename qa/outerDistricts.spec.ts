import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {packedWorld} from './packedWorld.ts'
import {privateOutlines,surveyedHomes} from '../homeSurvey.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import {surveyedHome} from '../src/surveyedHome.ts'
import {Player} from '../src/motion.ts'
import type {Building} from '../src/types.ts'

const {city,world}=packedWorld
const read=(name:string)=>JSON.parse(readFileSync(`data/${name}.json`,'utf8'))
const inside=(b:Building,[x0,z0,x1,z1]:number[])=>b.p[0][0]>x0&&b.p[0][0]<x1&&b.p[0][1]>z0&&b.p[0][1]<z1

test('every derived layer reaches the districts beyond the first map edge',()=>{
  // The map grew after these surveys, and each stopped at the old rectangle.
  const boxes={Pidporozhnianka:[1500,-9900,3500,-6400],Kichkas:[1900,-6400,4000,-5620],
    DD:[8131,-2400,9300,-800],'Verkhnia Khortytsia':[-9000,-2500,-6400,600],Malyshivka:[-9200,-9900,-4714,-5620]}
  for(const [name,box] of Object.entries(boxes)){
    const homes=city.buildings.filter((b:Building)=>surveyedHome(b.id)&&inside(b,box)).length
    assert.ok(homes>200,`${name}: ${homes}`)
  }
  const rows=city.buildings.filter((b:Building)=>b.garageEdges&&b.p[0][0]<-4714)
  assert.ok(rows.length>100,`${rows.length} garage rows west of the old edge`)
})

test('added garages leave roads, stops and named places open',()=>{
  const added=city.buildings.filter((b:Building)=>b.id>=92_500_000_000&&b.id<93_000_000_000)
  assert.ok(added.length>700)
  for(const b of added){
    const x=b.p.reduce((s,p)=>s+p[0],0)/b.p.length,z=b.p.reduce((s,p)=>s+p[1],0)/b.p.length
    const {d,edge}=world.street(x,z)
    assert.ok(!edge||/foot|path|step|track|rail|tram/.test(edge.r.type)||d>edge.r.w/2,String(b.id))
    assert.ok(!world.wet(x,z),String(b.id))
  }
})

test('the pier at the Kichkas beach can be walked from the shore to its end',()=>{
  // The mapped footway ends on the narrow walk; the quay crosses its far end.
  const player=new Player(world),route=[[2349.26,-6100.15],[2343.54,-6109.54],[2347.42,-6115.88],[2351.3,-6123.4],[2357.9,-6136.9],[2350.5,-6144.2]]
  for(let i=1;i<route.length;i++)for(let k=0;k<=60;k++){
    const [x,z]=route[i-1],[u,v]=route[i],a=x+(u-x)*k/60,b=z+(v-z)*k/60
    assert.ok(player.free(a,b,false),`gap at ${a.toFixed(1)}, ${b.toFixed(1)}`)
  }
  assert.ok(world.wet(2354,-6142)&&world.pierAt(2354,-6142))
})

test('mapped cliffs on the Baburka bank raise stone above the water',()=>{
  const ids=new Set([403322839,403322899,554614178,414407689])
  const cliffs=read('outcrops').filter((r:{id:number})=>ids.has(r.id))
  assert.equal(cliffs.length,ids.size)
  for(const {id,p} of cliffs)assert.ok(p.some(([x,z]:number[])=>world.near(x,z).stone?.some(v=>v>89)),String(id))
})

test('the Lakhtynska mound rises above the yard',()=>{
  assert.ok(world.height(-5054.74,4024.45)>world.height(-5054.74,4046)+2)
  assert.ok(world.height(-5054.74,4024.45)>world.height(-5033,4024.45)+2)
})

test('plain outlines in private streets are one-storey homes, as the labelled ones are',()=>{
  const source=[...read('city').buildings,...read('garageSurvey'),...surveyedHomes(read('homeSurvey'))]
  const plain=privateOutlines(source)
  const labelled=plain.filter(({b}:{b:Building})=>b.levels!=null)
  assert.ok(labelled.length>200)
  assert.ok(labelled.filter(({b}:{b:Building})=>b.levels===1).length>labelled.length*.97)
  const drawn=new Map<number,Building>(city.buildings.map((b:Building)=>[b.id,b]))
  const open=plain.filter(({b}:{b:Building})=>b.levels==null&&b.height==null)
  assert.ok(open.length>14000)
  const tall=open.filter(({b}:{b:Building})=>drawn.has(b.id)&&buildingStyle(drawn.get(b.id)!).levels>1)
  // Hand-written profiles and photographed houses keep their own storeys.
  assert.ok(tall.length<60,`${tall.length}: ${tall.slice(0,20).map(({b}:{b:Building})=>b.id)}`)
})
