import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {surveyWorld} from './surveyWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {institutions,plaque} from '../src/institutionPlan.ts'
import {Player} from '../src/motion.ts'
import {administration,stair} from '../src/places/entrances/zavodskyiAdministration.ts'
import type {Point} from '../src/types.ts'

const {world,city}=surveyWorld
const building=world.city.buildings.find(b=>b.id===administration)!
const [a,c]=building.p,w=Math.hypot(a[0]-c[0],a[1]-c[1]),u=(a[0]-c[0])/w,v=(a[1]-c[1])/w
const at=(d:number,offset=0):Point=>[c[0]+u*(w/2+offset)-v*d,c[1]+v*(w/2+offset)+u*d]

test('the Zavodskyi town hall landmark identifies the public building facing the tram',()=>{
  const {landmarks}=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const [name,kind,x,z]=landmarks.find((row:unknown[])=>row[5]==='n5160786122')
  assert.equal(building.number,'56')
  assert.equal(building.name,name)
  assert.equal(building.amenity,kind)
  assert.ok(Math.hypot(x-at(-2)[0],z-at(-2)[1])<1)
  const style=buildingStyle(building),i=institutions.get(building)!
  assert.equal(style.levels,4)
  assert.ok(style.publicHall&&!style.domesticBalconies)
  assert.equal(i.kind,'civic')
  assert.ok(plaque(i).join(' ').includes(name.toUpperCase()))
})

test('walk from the pavement up the six steps and back, with railings and no vehicle access',()=>{
  const player=new Player(world),end=at(0)
  const entry=world.approaches.find(a=>a.buildingId===administration)!
  assert.deepEqual(entry.steps,stair)
  const apron=city.areas.find(a=>a.id===-administration)!
  assert.equal(apron.type,'pedestrian')
  assert.ok(apron.p.every(p=>Math.abs(Math.abs((p[0]-end[0])*u+(p[1]-end[1])*v)-2.92)<.01))
  for(const s of [-1,1])assert.ok(world.wall(...at(2,s*stair.width/2),.32))
  assert.ok(world.wall(...at(2),.93))
  player.place({...city.places[0],p:at(20),target:end})
  for(let i=0;i<700;i++)player.tick(1/60,1,0,false,false,false)
  const gap=Math.hypot(player.x-end[0],player.z-end[1])
  assert.ok(gap>.31&&gap<1.1,String(gap))
  assert.ok(Math.abs(player.y-entry.floor)<.04)
  for(let i=0;i<270;i++)player.tick(1/60,-1,0,false,false,false)
  assert.ok(Math.hypot(player.x-end[0],player.z-end[1])>5)
  assert.ok(Math.abs(player.y-world.ground(player.x,player.z))<.04)
})

test('the administration keeps both roof levels and its glazed front at every detail level',async()=>{
  const out=await build({stdin:{contents:`export {buildingHooks} from './src/places/registry.ts'
    export {batches} from './src/masonry.ts'`,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {buildingHooks,batches}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
  for(const lod of [0,1,2]){
    const b=batches(),roofs:number[]=[]
    const cap=(_:unknown,ring:Point[],h:number)=>{assert.equal(ring.length,4);roofs.push(h)}
    assert.equal(buildingHooks.get(administration).shell({building,b,y:0,bottom:-1,top:14.66,elevation:()=>0,lod,cap}),true)
    assert.deepEqual(roofs,[14.66,11.16])
    for(const buf of [b.plain,b.glass,b.brick,b.stucco])assert.ok(buf.positions.length&&buf.positions.every(Number.isFinite))
    assert.equal(b.sign.positions.length>0,lod<2)
  }
})
