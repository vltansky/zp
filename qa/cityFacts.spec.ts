import test from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {applyFloorGuesses} from '../src/floorGuess.ts'
import {countedFloors} from '../src/countedFloors.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {Sight,aim,check,flatten,inside,links,load,lonLat,problems,project,sample,share,wallOf} from './cityFacts.mjs'

const batch=(more={})=>({batch:'t',date:'2026-12-28',pick:'survey',source:'photo',rights:'reference only',captured:'2016-08',items:[{way:1,fact:'levels',value:5}],...more})
const row=(o:object)=>flatten([batch({items:[o]})])

test('every stored observation is well formed and names a building',()=>{
  const batches=load()
  assert.deepEqual(batches.flatMap(problems),[])
  const ways=new Set(surveyWorld.world.city.buildings.map(b=>b.id))
  assert.deepEqual(flatten(batches).filter(o=>!ways.has(o.way)),[])
})
test('the game draws the floors and walls that were seen',()=>{
  // World applies corrections from places/ that the raw map lacks. One of them once dropped a photographed wall.
  const {world}=surveyWorld,seen=flatten(load()),{buildings}=structuredClone(world.city)
  applyFloorGuesses(buildings)
  const drawn=new Map(buildings.map(b=>{
    const s=buildingStyle(b)
    return [b.id,{levels:s.levels,wall:wallOf(s)}]
  }))
  assert.deepEqual(check(seen.filter(o=>o.fact!=='entrances'),drawn).differ,[])
  const counted=new Set(seen.filter(o=>o.fact==='levels').map(o=>o.way))
  assert.deepEqual([...countedFloors.keys()].filter(id=>!counted.has(id)),[],'a counted house needs a line in qa/seen/')
})
test('a batch without provenance, a silent blank or a peeked random sample is refused',()=>{
  assert.deepEqual(problems(batch()),[])
  assert.match(problems(batch({rights:''})).join(),/rights/)
  assert.match(problems(batch({captured:'yesterday'})).join(),/captured/)
  assert.match(problems(batch({items:[{way:1,fact:'levels',value:null}]})).join(),/what hid it/)
  assert.match(problems(batch({items:[{way:1,fact:'levels',value:5.5}]})).join(),/not a possible/)
  assert.match(problems(batch({items:[{way:1,fact:'levels',value:'?'}]})).join(),/not a possible/)
  assert.match(problems(batch({pick:'random'})).join(),/blind/)
})
test('a later photo, an accepted difference and a blank are not contradictions',()=>{
  const drawn=new Map([[1,{levels:2}]])
  assert.equal(check(row({way:1,fact:'levels',value:5}),drawn).differ.length,1)
  assert.equal(check(row({way:1,fact:'levels',value:5,captured:'2020'}),drawn).late.length,1)
  assert.equal(check(row({way:1,fact:'levels',value:5,accepted:'hand built'}),drawn).accepted.length,1)
  assert.equal(check(row({way:1,fact:'levels',value:null,note:'trees'}),drawn).unseen.length,1)
  assert.equal(check(row({way:2,fact:'levels',value:5}),drawn).gone.length,1)
  assert.equal(check([...row({way:1,fact:'levels',value:5}),...row({way:1,fact:'levels',value:2})],drawn).split.length,1)
})
test('a small sample admits how little it knows and a seed repeats',()=>{
  const few=share(9,12)!,many=share(300,400)!
  assert.ok(few.high-few.low>.4&&many.high-many.low<.1)
  assert.equal(share(0,0),null)
  const ids=Array.from({length:100},(_,i)=>i)
  assert.deepEqual(sample(ids,9,'a'),sample([...ids].reverse(),9,'a'))
  assert.notDeepEqual(sample(ids,9,'a'),sample(ids,9,'b'))
  assert.equal(new Set(sample(ids,200,'a')).size,100)
})
test('cameras stand on the street side, outside houses, and look at the wall',()=>{
  const house={id:1,p:[[0,0],[60,0],[60,14],[0,14]]},road={type:'residential',name:'South',p:[[-50,45],[110,45]]}
  const open=new Sight({buildings:[house],roads:[road]}).views(house)
  // The long wall faces the street; the opposite one is never claimed.
  assert.equal(open[0].wall,2)
  assert.ok(!open.some(v=>v.wall===0))
  assert.ok(Math.abs(open[0].heading)<12||open[0].heading>348)
  const blocker={id:2,p:[[-60,20],[120,20],[120,40],[-60,40]]}
  assert.deepEqual(new Sight({buildings:[house,blocker],roads:[road]}).views(house),[])
  // A footway has no panoramas.
  assert.deepEqual(new Sight({buildings:[house],roads:[{...road,type:'footway'}]}).views(house),[])
  const leafy=new Sight({buildings:[house],roads:[road]},Array.from({length:30},(_,i)=>[i*5-40,30])).views(house)
  assert.ok(leafy[0].score<open[0].score)
  assert.ok(inside([30,7],house.p)&&!inside([30,20],house.p))
})
test('the panorama and the game look along one ray',()=>{
  const at=project([35.1186,47.8406]),{heading,pitch}=aim(at,[at[0]+30,at[1]],15),{game,panorama}=links({at,heading,pitch})
  assert.equal(Math.round(heading),90)
  assert.ok(Math.abs(game.yaw-Math.PI/2)<.001)
  assert.ok(panorama.includes('35.118600%2C47.840600'))
  assert.ok(Math.abs(lonLat(at)[1]-47.8406)<1e-9)
})

test('one visible wall can supply another street angle without duplicating the survey ranking',()=>{
  const house={p:[[0,0],[60,0],[60,14],[0,14]]}
  const views=(road:number[][])=>new Sight({buildings:[house],roads:[{type:'residential',p:road}]})
  const sight=views([[5,45],[55,45]])
  const [front,second]=sight.views(house,5,{alternate:true})
  assert.deepEqual(sight.views(house),[front])
  assert.equal(second.wall,front.wall)
  const gap=Math.abs(second.heading-front.heading)
  assert.ok(Math.min(gap,360-gap)>=15)
  assert.equal(views([[30,45],[31,45]]).views(house,5,{alternate:true}).length,1)
})
