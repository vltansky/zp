import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {monuments} from '../src/monumentPlan.ts'
import {genericMonuments,excludedMonuments,classify,formOf,footprint,genericBarriers} from '../src/genericMonumentPlan.ts'
import {World,nearest,distance} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {sites} from '../src/memorySites.ts'
import type {Point} from '../src/types.ts'

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const blocked=buildLandmarkObstacles(city)
const items:{p:Point;name?:string}[]=city.items.filter((i:{type:string})=>i.type==='monument')
const toWorld=({p:[x,z],yaw}:{p:Point;yaw:number},u:number,v:number):Point=>
  [x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw)]

test('Archetype follows the OSM memorial tag and the name',()=>{
  const cases:[string,string,string][]=[
    ['Тарас Шевченко','','figure'],['Воїнам 274 стрілкової дивізії','','stele'],['Прикордонникам','','stele'],
    ['','','stele'],['Мемориал погибшим ВОВ','war_memorial','obelisk'],['Вічний вогонь','','flame'],
    ['МЛ-20','','gun'],['Т-34-85','','tank'],['Т-34-76 (башта)','','turret'],['Аеро Л-29 «Дельфін»','','jet'],
    ['Універсал-2','','tractor'],['Паротяг 9П-260','','engine'],['Половецька баба','','idol'],
    ['Святилище доби бронзи','','circle'],['Могила Осипа Гладкого (Кенотаф)','','cross'],
    ['Братська могила загиблих 1917-1920','','stele'],['Комбат','','relief'],['Дружба народов','statue','group'],
    ['Пам\'ятна дошка','','plaque'],['Памятник Днепру','plaque','plaque']]
  for(const [name,memorial,form] of cases)assert.equal(classify(name,memorial),form,name)
})

test('Every ingested monument is sculpted, generic or excluded exactly once',()=>{
  const owners=items.map(({p})=>[
    monuments.filter(m=>m.p[0]===p[0]&&m.p[1]===p[1]).length,
    genericMonuments.filter(m=>distance(m.p,p)<1.6).length,
    excludedMonuments.filter(m=>m.p[0]===p[0]&&m.p[1]===p[1]).length])
  owners.forEach((o,i)=>assert.equal(o[0]+o[1]+o[2],1,String(items[i].p)))
  const nodes=[...monuments,...genericMonuments,...excludedMonuments].map(m=>m.node)
  assert.equal(new Set(nodes).size,nodes.length)
  for(const m of genericMonuments)assert.ok(items.some(i=>distance(i.p,m.p)<1.6),String(m.node))
})

test('Monuments installed after summer 2016 stay out of the 2015-2016 city',()=>{
  // Unveiling dates from uk-wiki, zaporizhzhia.city and news reports (docs/monuments.md).
  for(const node of [7445085831,7529529185,12501041526,13961871568,13961871587,12311685268,9485619043,7446798460,6419959426])
    assert.ok(excludedMonuments.some(m=>m.node===node)&&!genericMonuments.some(m=>m.node===node)&&!monuments.some(m=>m.node===node),String(node))
  for(const m of genericMonuments){
    const installed=/^(\d{4})/.exec(m.since)
    if(installed)assert.ok(Number(installed[1])<=2016,m.node+' '+m.since)
  }
  // Removed after 2016, so it still stands: the ML-20 howitzer (2022).
  assert.ok(genericMonuments.some(m=>m.node===1672652107&&formOf(m)==='gun'))
})

test('Pedestals block walkers on their footprint and leave the approach clear',()=>{
  for(const m of genericMonuments){
    const form=formOf(m),[w,d]=footprint(m)
    if(form==='wallPlaque')continue
    assert.ok(blocked(...m.p,.32),'centre '+m.node)
    if(form==='jet'||form==='circle')continue
    const far=Math.max(w,d)/2-.3
    assert.ok(blocked(...toWorld(m,w>=d?far:0,w>=d?0:far),.32),'end '+m.node)
    assert.ok(!blocked(...toWorld(m,0,d/2+2.2),.32),'approach '+m.node)
  }
  let n=0
  genericBarriers(()=>n++)
  assert.ok(n>=genericMonuments.length-3)
})

test('Plinths sit on dry ground clear of walls and carriageways',()=>{
  for(const m of genericMonuments){
    const form=formOf(m),[w,d]=footprint(m)
    if(form==='wallPlaque'){
      let edge=Infinity
      for(const b of world.near(...m.p).walls)for(let i=0;i<b.p.length;i++)
        edge=Math.min(edge,distance(m.p,nearest(...m.p,b.p[i],b.p[(i+1)%b.p.length])))
      assert.ok(edge<.1,'wall plaque '+m.node)
      continue
    }
    assert.ok(!world.wet(...m.p),'wet '+m.node)
    assert.ok(!world.wall(...m.p,Math.min(w,d)/2),'wall '+m.node)
    const {edge,d:gap}=world.street(...m.p,false,true)
    if(edge)assert.ok(gap-edge.r.w/2>Math.max(w,d)/2,'road '+m.node)
  }
})

test('no generic monument stands inside a rebuilt memory site',()=>{
  const rebuilt=new Set(sites.map(s=>s.node))
  assert.deepEqual(genericMonuments.filter(m=>rebuilt.has(m.node)).map(m=>m.node),[])
})
