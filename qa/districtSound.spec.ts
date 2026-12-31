import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bazaars} from '../src/bazaarGrounds.ts'
import {spillwayWay,lockWay,forebayWay} from '../src/dniproHesPlan.ts'
import {districtSound} from '../src/districtSound.ts'
import {random,type World} from '../src/geography.ts'
import {key,size} from '../src/grid.ts'
import {shot,shotStride} from '../src/soundField.ts'
import {chatter,children,districtClips,cityClips,vendors} from '../src/streetClips.ts'
import type {City,Point} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const city:City=surveyCity
const make=(p:Point,values={})=>{
  const cells=new Map([[key(Math.floor(p[0]/size),Math.floor(p[1]/size)),{
    edges:[],areas:[],walls:[],items:[],details:[],...values
  }]])
  return districtSound({city,cells} as World,random(500))
}
function hear(p:Point,values={},hour=12,rain=false,type=''){
  const local=make(p,values),layers=new Set<string>(),clips:number[]=[],times:number[]=[]
  const [x,z]=p,items=type?[{type,p}]:[]
  let hits=0
  for(let t=0;t<110;t+=.5){
    const {voices,shots}=local.tick(t,{x,z},items,hour,rain)
    for(const v of voices){
      layers.add(v.layer)
      assert.ok(Object.values(v.row).every(Number.isFinite))
    }
    if(!shots)continue
    times.push(t)
    assert.ok(shots.every(Number.isFinite))
    assert.equal(shots.length%shotStride,0)
    for(let i=0;i<shots.length;i+=shotStride){
      if(shots[shot.kind+i]===4)clips.push(shots[shot.clip+i])
      else hits++
    }
  }
  local.reset()
  assert.equal(local.tick(200,{x,z},items,hour,rain).shots,undefined)
  return {layers,clips,times,hits}
}
test('the entire Dnipro bank and island holes play waves, with machinery at all three hydro spans',()=>{
  const rivers=city.areas.filter(a=>a.type==='water'&&Math.abs(a.p.reduce((s,[x,z],i)=>{
    const [u,v]=a.p[(i+1)%a.p.length]
    return s+x*v-z*u
  },0))>2e6)
  assert.equal(rivers.length,2)
  const local=make([0,0])
  for(const a of rivers){
    for(const ring of [a.p,...a.holes??[]])for(const [x,z] of ring)
      assert.ok(local.tick(0,{x,z},[],10,false).voices.some(v=>v.layer==='river'))
    const {clips}=hear(a.p[0])
    assert.ok(districtClips.wave.every(c=>clips.includes(c)))
  }
  for(const id of [spillwayWay,lockWay,forebayWay]){
    const r=city.roads.find(r=>r.id===id)!
    const [a,b]=r.p
    const layers=hear(a,{edges:[{a,b,r}]}).layers
    assert.ok(layers.has('spillway')&&layers.has('spray'))
  }
})
test('all market gates carry daytime conversations with irregular pauses and close at night',()=>{
  for(const b of bazaars){
    const p=b.gate?.at??b.ground[0]
    const {clips,times}=hear(p)
    assert.ok(clips.some(c=>chatter.includes(c)),b.name)
    assert.ok(new Set(times.slice(1).map((t,i)=>t-times[i])).size>2)
    assert.ok(!hear(p,{},2).clips.some(c=>chatter.includes(c)),b.name)
  }
})
test('industrial and residential streets, playgrounds, woods and rail have separate local cues',()=>{
  const p:Point=[100,100],q:Point=[116,100],r:Point=[100,116]
  const woods={areas:[{type:'wood',p:[[80,80],[120,80],[120,120],[80,120]]}]}
  const forest=hear(p,woods)
  assert.ok(forest.layers.has('rustle')&&forest.layers.has('insects'))
  assert.ok(districtClips.peck.every(c=>forest.clips.includes(c)))
  assert.equal(hear(p,woods,12,true).clips.length,0)
  assert.ok(hear(p,{edges:[{a:p,b:q,r:{type:'rail'}}]},2).layers.has('freight'))
  const mill=hear(p,{walls:[{type:'industrial',p:[p,q,r]}]})
  assert.ok(mill.layers.has('ventilation')&&mill.hits>0)
  assert.ok(hear(p,{edges:[{a:p,b:q,r:{name:'Соборний проспект'}}]},8).hits>0)
  assert.ok(hear(p,{details:[{kind:'playground',p:[p]}]}).hits>0)
  assert.ok(hear(p,{},12,false,'yard').clips.some(c=>districtClips.gate.includes(c)))
  assert.ok(hear(p,{},12,false,'flat').clips.includes(districtClips.door[0]))
  const data=cityClips()
  for(const c of Object.values(districtClips).flat()){
    assert.ok(data[c].some(x=>Math.abs(x)>.2))
    assert.equal(data[c][0],0)
    assert.equal(data[c].at(-1),0)
  }
})

test('vendors offer only the goods of the local market, and never call all night',()=>{
  for(const b of bazaars){
    // Ювілейний has covered rows but no documented entrance arch.
    const p=b.gate?.at??b.rowOrigins![0]
    const {clips}=hear(p)
    const produce=b.trades.some(([trade])=>trade==='produce')
    const clothes=b.trades.some(([trade])=>trade==='clothes'||trade==='secondhand')
    const says=(lines:number[])=>clips.some(c=>lines.includes(c))
    assert.ok(says(vendors.all),b.name)
    assert.equal(says(vendors.produce),produce,b.name)
    assert.equal(says(vendors.clothes),!produce&&clothes,b.name)
    assert.ok(!hear(p,{},23).clips.some(c=>Object.values(vendors).flat().includes(c)),b.name)
  }
})

test('distant playground voices vary during dry daylight and stop in rain or at night',()=>{
  const p:Point=[100,100],site={details:[{kind:'playground',p:[p]}]}
  const turns=hear(p,site,16).clips.filter(c=>children.includes(c))
  assert.ok(turns.length>2)
  assert.ok(turns.every((clip,i)=>!i||clip!==turns[i-1]))
  assert.ok(!hear(p,site,16,true).clips.some(c=>children.includes(c)))
  assert.ok(!hear(p,site,2).clips.some(c=>children.includes(c)))
})

test('only the Lovers’ Clock strikes on a live hour crossing, never on arrival or resume',()=>{
  const clocks=city.items.filter(i=>i.type==='clock')
  assert.deepEqual(clocks.map(c=>c.name),['Годинник закоханих'])
  const [x,z]=clocks[0].p,local=make([x,z])
  const at=(minute:number,offset=0)=>local.tick(0,{x:x+offset,z},[],minute/60,false).shots
  assert.equal(at(600),undefined)
  assert.equal(at(659),undefined)
  const bell=at(660,12)!
  assert.ok(bell?.length&&bell.length<=shotStride*6)
  for(let i=0;i<bell.length;i+=shotStride){
    assert.equal(bell[i+shot.x],Math.fround(x))
    assert.equal(bell[i+shot.z],Math.fround(z))
    assert.equal(bell[i+shot.street],1)
    assert.equal(bell[i+shot.mode],0)
  }
  assert.equal(at(660),undefined)
  assert.equal(at(720),undefined)
  at(779);local.reset()
  assert.equal(at(780),undefined)
  at(839,110)
  assert.equal(at(840,110),undefined)
  at(1439)
  assert.ok(at(0))
})

test('Dnipro wash swells and recedes while the listener stands still',()=>{
  const p=city.areas.find(a=>a.type==='water'&&a.p.some(([x,z])=>Math.hypot(x-a.p[0][0],z-a.p[0][1])>3000))!.p[0]
  const local=make(p)
  const levels=Array.from({length:40},(_,i)=>local.tick(i*.25,{x:p[0],z:p[1]},[],12,false,.5).voices.find(v=>v.layer==='river')!.row.level!)
  assert.ok(Math.max(...levels)>1.3*Math.min(...levels))
  assert.ok(Math.max(...levels)<.16)
})
