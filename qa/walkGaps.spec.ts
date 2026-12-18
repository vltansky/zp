import {test} from 'node:test'
import assert from 'node:assert/strict'
import {walkGaps,nextGaps,surveyHistory} from './walkGaps.ts'

test('The gap survey carries distance over bends, ignoring coincident vertices',()=>{
  const gaps=walkGaps([[0,0],[0,0],[0,14],[14,14]],()=>true)
  assert.equal(gaps.length,1)
  assert.equal(gaps[0].length,28)
  assert.deepEqual(gaps[0].middle,[0,14])
  assert.deepEqual(gaps[0].start,[0,2])
})
test('No gap bridges an occupied station or extends past a path end',()=>{
  const gaps=walkGaps([[0,0],[82,0]],([x])=>x<40||x>44)
  assert.deepEqual(gaps.map(g=>g.length),[40,36])
  assert.deepEqual(walkGaps([[0,0],[23,0]],()=>true),[])
})

test('The second sweep changes sections without forgetting an older visit',()=>{
  const gap=(road:number,x:number,length:number)=>({road,anchor:'one',middle:[x,0] as [number,number],length})
  const input=[gap(9,0,70),gap(4,60,45),gap(3,61,45),gap(5,215,30)]
  assert.deepEqual(nextGaps(input,[]).map(s=>s.road),[9])
  assert.deepEqual(nextGaps(input,[input[0].middle]).map(s=>s.road),[3])
  assert.deepEqual(nextGaps(input,[[0,0],[60,0]]).map(s=>s.road),[5])
  assert.deepEqual(nextGaps(input,[[0,0],[60,0],[215,0]]),[])
})

test('survey distinguishes a paved apron from a park walk and a sidewalk at the same landmark',async()=>{
  const {gapContext}=await import('./walkGaps.ts')
  const square={type:'pedestrian',p:[[0,0],[50,0],[50,40],[0,40]]} as const
  const context=(x:number,z:number,footway?:string)=>gapContext([x,z],footway,[{...square,p:square.p.map(([u,v])=>[u,v])}])
  assert.equal(context(24,24,'sidewalk'),'apron')
  assert.equal(context(1,1,'sidewalk'),'sidewalk')
  assert.equal(context(80,80),'walk')
})

test('flag a cinema entrance inside a long gap even when its midpoint is past the steps',()=>{
  const [approach]=walkGaps([[1799.77,941.01],[1735,890.64]],()=>true)
  assert.equal(approach.entrance,true)
  const [ordinary]=walkGaps([[1799.77,941.01],[1760,910.08]],()=>true)
  assert.equal(ordinary.entrance,false)
})

test('revisit changed paths even if an unchanged nearby viewpoint would hide them',()=>{
  const gap=(road:number,x:number)=>({road,anchor:String(road),middle:[x,0] as [number,number],length:60})
  const rows=[gap(1,0),gap(2,75),gap(3,160),gap(4,245)]
  const history=rows.map(g=>g.middle)
  history[0]=[-36,0]
  const changes={removed:[{x:42,z:0}],added:[{x:245,z:10}]}
  const retained=surveyHistory(rows,history,changes)
  assert.deepEqual(nextGaps(rows,retained).map(g=>g.road),[1,2,4])
  assert.deepEqual(nextGaps(rows,[...retained,...history]),[])
  assert.deepEqual(nextGaps(rows,history),[])
})

test('a changed fixture reopens both sites, unchanged fixtures ignore order and rounding',async()=>{
  const {fixtureChanges}=await import('./walkGaps.ts')
  const tree=['tree',[0,1]] as [string,[number,number]]
  const seat=['seat',[20,3]] as [string,[number,number]]
  const {added,removed}=fixtureChanges([tree,seat],[['seat',[20.0001,3]],['lamp',[0,1]],['tree',[120,7]]])
  assert.deepEqual(added,[{kind:'lamp',x:0,z:1},{kind:'tree',x:120,z:7}])
  assert.deepEqual(removed,[{kind:'tree',x:0,z:1}])
})

test('a public boulevard keeps both ends and follows the bend across long segments',async()=>{
  const {routeSamples}=await import('./walkGaps.ts')
  const path:[number,number][]=[[0,0],[0,0],[0,160],[180,160]]
  const samples=routeSamples(path)
  assert.deepEqual(samples.at(0),[0,0])
  assert.deepEqual(samples.at(-1),[180,160])
  assert.ok(samples.every(([x,z])=>x===0||z===160))
  for(const p of [[0,80],[0,160],[90,160]])assert.ok(samples.some(([x,z])=>Math.hypot(x-p[0],z-p[1])<=65))
  assert.deepEqual(routeSamples([]),[])
})

test('the street beside a walk can differ from its landmark, even across a long edge',async()=>{
  const {nearbyStreet}=await import('./walkGaps.ts')
  const street=(name:string,z:number)=>({r:{name},a:[-100,z] as [number,number],b:[110,z] as [number,number]})
  const edges=[street('Бульвар',30),street('Проспект',12),street('',4)]
  assert.deepEqual(nearbyStreet([0,0],edges),{name:'Проспект',metres:12})
  assert.deepEqual(nearbyStreet([0,0],edges.reverse()),{name:'Проспект',metres:12})
  assert.equal(nearbyStreet([0,100],edges),undefined)
})

test('the canopy audit includes camera-only courtyards and keeps repeated road sections distinct',async()=>{
  const {canopyStops}=await import('./walkGaps.ts')
  const gaps=[{road:2,name:'Square',middle:[5,10] as [number,number]},{road:2,name:'Square',middle:[35,10] as [number,number]}]
  const stops=canopyStops(gaps,[{id:'belYard',x:-4103,z:-2695,label:'Boulevard'}])
  assert.deepEqual(stops.map(t=>t.id),['road-2-0','road-2-1','belYard'])
  assert.equal(stops[2].x,-4103)
})

test('an empty repeat keeps the filtered history and a link to the inspected sections',async()=>{
  const {finishSweep}=await import('./walkGaps.ts')
  const result=finishSweep('round-1',[[5,10]],[])
  assert.deepEqual(result.visited,[[5,10]])
  assert.match(result.report,/round-1\/sections.md/)
  assert.match(result.report,/Новых ракурсов нет/)
  const later=finishSweep('round-2',[[6,10]],['first'])
  assert.match(later.report,/first/)
  assert.doesNotMatch(later.report,/Новых ракурсов нет/)
})

test('a bare walk needs camera coverage on both sides of the page seam',async()=>{
  const {bareWalks}=await import('./walkGaps.ts')
  const path={middle:[127,32] as [number,number],context:'walk',entrance:false}
  const audit={keys:[0],trunks:[] as [number,number][]}
  assert.throws(()=>bareWalks([path],audit),/coverage/)
  audit.keys.push(65536)
  assert.deepEqual(bareWalks([path,{...path,entrance:true},{...path,context:'apron'}],audit),[path])
  audit.trunks.push([129,32])
  assert.deepEqual(bareWalks([path],audit),[])
})

test('reverse survey starts at an accepted sample even when the footway turns',()=>{
  const [gap]=walkGaps([[0,0],[0,14],[14,14]],()=>true)
  assert.deepEqual(gap.end,[12,14])
  const split=walkGaps([[0,0],[82,0]],([x])=>x<40||x>44)
  assert.deepEqual(split.map(g=>g.end),[[38,0],[78,0]])
})

test('return visits follow changed crown evidence and distinguish two segments on the same way',async()=>{
  const {circuitStops}=await import('./walkGaps.ts')
  const rows=[9,9,4].map((road,x)=>({road,middle:[x,0] as [number,number]}))
  const queue=rows.map(({road},x)=>({id:'road-'+road+'-'+x,x,z:0,rendered:2-x,unmatched:[[x,0,8]]}))
  const batch=circuitStops(rows,queue,[],2)
  assert.deepEqual(batch.map(v=>v.index),[2,1])
  const history=batch.map(v=>v.signature)
  assert.deepEqual(circuitStops(rows,queue,history,2).map(v=>v.index),[0])
  queue[1].rendered=0
  const changed=circuitStops(rows,queue,history,2)
  assert.deepEqual(changed.map(v=>v.index),[1])
  assert.deepEqual(circuitStops(rows,queue,[...history,changed[0].signature],2).map(v=>v.index),[0])
  queue[1].z=5
  assert.throws(()=>circuitStops(rows,queue,history,2),/Stale/)
})

test('a short final dogleg uses the last full straight approach for the reverse walk',()=>{
  const [gap]=walkGaps([[0,0],[0,38],[10,38]],()=>true)
  assert.deepEqual(gap.end,[8,38])
  assert.deepEqual(gap.back,[0,38])
  assert.deepEqual(gap.toward,[0,22])
  const [bend]=walkGaps([[0,0],[0,14],[14,14]],()=>true)
  assert.deepEqual(bend.back,[12,14])
  assert.deepEqual(bend.toward,[4,14])
})
