import {mirrorStrip} from '../src/spillwayReflection.ts'
import {packedWorld} from './packedWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance} from '../src/geography.ts'
import {railPaint} from '../src/bridgePlan.ts'
import {damRailPaint,damWalkRise,forebayWay,lockWay,spillwaySections,spillwayWay} from '../src/dniproHesPlan.ts'
import {footPaths} from '../src/footPaths.ts'
import {Player} from '../src/motion.ts'

const {world:w}=packedWorld
const player=new Player(w)
const ways=[spillwayWay,forebayWay,lockWay]

test('the three DniproHES decks carry both lanes and pavements in both directions',()=>{
  for(const id of ways){
    const r=w.city.roads.find(r=>r.id===id)!
    const run=w.crossingAt(...r.p[1])
    assert.equal(run?.road.id,id)
    assert.ok(run)
    for(const e of run.segments){
      const heading=Math.atan2(e.u,-e.v)
      for(let s=e.start+Math.min(3,e.len/2);s<e.end;s+=9){
        for(const [side,yaw] of [[-1,heading],[1,heading+Math.PI]]){
          const [x,y,z]=run.pos(s,side*2.6)
          player.y=y
          assert.ok(player.free(x,z,true,yaw),id+' blocked lane at '+s)
          assert.ok(Math.abs(w.ground(x,z,undefined,true)-y)<.16,id+' misplaced deck at '+s)
          const [u,,v]=run.walk(s,side)
          assert.ok(player.free(u,v,false),id+' blocked pavement at '+s)
          const [a,,b]=run.pos(s,side*(run.profile.half-.06))
          assert.ok(!player.free(a,b,false),id+' missing rail at '+s)
        }
      }
    }
  }
})

test('the spillway road clears upper water and meets the forebay deck',()=>{
  const spillway=w.city.roads.find(r=>r.id===ways[0])!
  const run=w.crossingAt(...spillway.p[8])!
  const forebay=w.crossingAt(...w.city.roads.find(r=>r.id===ways[1])!.p[1])!
  for(let s=54;s<run.length;s+=10)assert.ok(run.top(s)>w.city.river!.levels[1]+1)
  assert.ok(Math.abs(run.top(run.length)-forebay.top(0))<1e-7)
})


test('the mapped dam has 47 continuous spillway bays between its abutments',()=>{
  const run=w.damCrossings.get(spillwayWay)!
  const sections=spillwaySections(run)
  assert.equal(sections.length,48)
  assert.equal(sections.at(-1)!.s-sections[0].s,760)
  for(const {s,toe,head} of sections){
    assert.ok(s>0&&s<run.length)
    assert.ok(toe<-8&&head>=10&&head-toe<=42+1e-8)
  }
})

test('the angled forebay seam supports both lanes between the deck end caps',()=>{
  const a=w.damCrossings.get(810577360)!,b=w.damCrossings.get(368431594)!
  const [x,y,z]=a.pos(a.length,0)
  const before=a.segments.at(-1)!,after=b.segments[0]
  const yaw=Math.atan2(before.u+after.u,-before.v-after.v)
  const [alongX,alongZ]=[Math.sin(yaw),-Math.cos(yaw)]
  for(const lane of [-2.8,-1.5,0,1.5,2.8]){
    for(let step=-15;step<=15;step++){
      const s=step*.12
      const px=x+s*alongX-lane*alongZ,pz=z+s*alongZ+lane*alongX
      assert.ok(player.free(px,pz,true,lane<0?yaw:yaw+Math.PI),'blocked seam')
      assert.ok(Math.abs(w.ground(px,pz,undefined,true)-y)<.055,`step at ${px},${pz}`)
    }
  }
})

test('the forebay pavement keeps its visible curb height across the deck handoff',()=>{
  const y=w.damCrossings.get(368431594)!.top(0)+.145
  const points:[[number,number],[number,number]]=[
    [-2001.4193343321954,-2207.0645910369326],[-2000.8260520154777,-2206.845625622606],
  ]
  for(const [x,z] of points){
    assert.ok(player.free(x,z,false))
    assert.ok(Math.abs(w.ground(x,z)-y)<.004,`sidewalk height at ${x},${z}`)
  }
})

test('both mapped dam pavements are represented by the shared decks and the land approaches',()=>{
  for(const id of [797316763,797316765]){
    const source=w.city.roads.find(r=>r.id===id)!
    assert.ok(source.bridge,'retain the source way and its original tag')
    assert.ok(!w.bridges.has(source),`duplicate elevated pavement ${id}`)
    for(const p of source.p)
      assert.ok(!w.near(...p).edges.some(e=>e.r===source),`duplicate pavement in the street index ${id}`)
  }
  const link=w.city.roads.find(r=>r.id===534994006)!
  for(let i=1;i<link.p.length;i++){
    const a=link.p[i-1],b=link.p[i],len=Math.hypot(b[0]-a[0],b[1]-a[1])
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    for(let s=4;s<len-4;s+=2)for(const t of [-6.3,-2.6,2.6,6.3]){
      const x=a[0]+s*dx-t*dz,z=a[1]+s*dz+t*dx
      assert.ok(Math.abs(w.ground(x,z)-w.height(x,z))<.18,`floating surface at ${x},${z}`)
    }
  }
})


test('all four land joins stay drivable and the deck walk aligns with its collision floor',()=>{
  const joins=[
    [spillwayWay,false,534994006],[lockWay,false,534994006],
    [lockWay,true,163080374],[forebayWay,true,198421045],
  ] as const
  for(const [id,end,bank] of joins){
    const run=w.damCrossings.get(id)!,station=end?run.length:0
    const [ox,y,oz]=run.pos(station,0)
    const anchor=run.road.p[end?run.road.p.length-1:0]
    const edge=w.near(...anchor).edges.find(e=>e.r.id===bank&&[e.a,e.b].some(p=>distance(anchor,p)<.01))!
    const [ex,ez]=distance(edge.a,anchor)<.01?edge.b:edge.a
    const span=Math.hypot(ex-ox,ez-oz),u=(ex-ox)/span,v=(ez-oz)/span
    for(const side of [-1,1]){
      const t=side*2.6,yaw=Math.atan2(u,-v)
      let previous:number|undefined
      for(let s=-3;s<=8;s+=.2){
        const [x,,z]=s<0?run.pos(station+(end?s:-s),end?t:-t):[ox+s*u-t*v,0,oz+s*v+t*u]
        assert.ok(player.free(x,z,true,yaw),`blocked bank lane ${id}/${end} at ${s}`)
        const actual=w.ground(x,z,undefined,true)
        if(previous!==undefined)assert.ok(Math.abs(actual-previous)<.19,`step at land join ${id}/${end}`)
        previous=actual
      }
      const [x,,z]=run.walk(station+(end?-2:2),side)
      assert.ok(w.height(x,z)<y+.01,`terrain showing through the curb at ${id}`)
      assert.ok(Math.abs(w.ground(x,z)-run.top(station+(end?-2:2))-damWalkRise)<.035)
    }
  }
})

test('crowd routes on each deck follow both rendered sidewalks',()=>{
  for(const run of w.damCrossings.values()){
    const [x,,z]=run.pos(run.length/2,0)
    const edges=footPaths(w,[x,z],60).filter(e=>e.source==='verge'&&e.total>200)
    const sides=new Set<number>()
    for(const e of edges){
      const p=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2] as const
      const {s,t}=run.locate(...p)
      if(s<0||s>run.length||Math.abs(t)>run.profile.half)continue
      assert.ok(Math.abs(t)>run.profile.curb)
      assert.ok(Math.abs(w.ground(...p)-run.top(s)-damWalkRise)<.01)
      sides.add(Math.sign(t))
    }
    assert.deepEqual([...sides].sort(),[-1,1],String(run.road.id))
  }
})

test('both dam railings carry the blue and yellow lengths of the 2016 street views',()=>{
  const {blue,yellow}=railPaint
  const spillway=w.damCrossings.get(spillwayWay)!,forebay=w.damCrossings.get(forebayWay)!,lock=w.damCrossings.get(lockWay)!
  // Colour on either side of the change next to each panorama, downstream then reservoir.
  for(const [run,side,s,low,high] of [
    [spillway,-1,386,blue,yellow],[spillway,-1,510,blue,yellow],[spillway,-1,603,yellow,blue],[spillway,-1,789,yellow,blue],
    [spillway,1,366,blue,yellow],[spillway,1,786.5,blue,yellow],[forebay,1,169,blue,yellow],
    [lock,-1,120.5,yellow,blue],[lock,-1,271,blue,yellow],
  ] as const){
    assert.equal(damRailPaint(run,side,s-2),low,`${run.road.id} ${side} below ${s}`)
    assert.equal(damRailPaint(run,side,s+2),high,`${run.road.id} ${side} above ${s}`)
  }
  // The western stele keeps the order of the July 2015 photograph.
  const bend=forebay.locate(-2029.78,-2237.66).s
  assert.equal(damRailPaint(spillway,1,845),yellow)
  assert.deepEqual([.1,.5,.9].map(k=>damRailPaint(forebay,1,bend*k)),[blue,yellow,blue])
  for(const id of ways){
    const run=w.damCrossings.get(id)!
    for(const side of [-1,1])for(let s=2;s<run.length-2;s+=4){
      assert.ok(damRailPaint(run,side,s))
      player.y=run.top(s)
      const [x,,z]=run.walk(s,side),[a,,b]=run.pos(s,side*(run.profile.half-.09))
      assert.ok(player.free(x,z,false)&&!player.free(a,b,false),`${id} ${side} ${s}`)
    }
  }
})


test('the crest, forebay and lock turn smoothly through the surveyed points',()=>{
  const crest=w.damCrossings.get(spillwayWay)!
  for(const id of ways){
    const run=w.damCrossings.get(id)!
    let last=id===forebayWay?crest.segments.at(-1):undefined
    for(const e of run.segments){
      if(last)assert.ok(last.u*e.u+last.v*e.v>Math.cos(Math.PI/30),`bend over 6 degrees on ${id} at ${e.start}`)
      last=e
    }
  }
})

test('forebay opens gradually without narrowing either sidewalk',()=>{
  const run=w.damCrossings.get(forebayWay)!
  for(const side of [-1,1]){
    let previous=5.5
    for(let s=0;s<=34;s++){
      const [x,,z]=run.pos(s,0),[u,,v]=run.pos(s,side*run.profile.curb)
      const [a,,b]=run.pos(s,side*run.profile.half)
      const width=Math.hypot(x-u,z-v)
      assert.ok(Math.abs(width-previous)<.08)
      assert.ok(Math.abs(Math.hypot(a-u,b-v)-1.65)<.01)
      const [px,py,pz]=run.walk(s,side)
      assert.ok(Math.abs(w.ground(px,pz)-py)<.02)
      previous=width
    }
    assert.ok(Math.abs(previous-6.7)<.01)
  }
})

test('reflected bays share their edges and face the downstream pool',()=>{
  const run=w.damCrossings.get(spillwayWay)!,sections=spillwaySections(run)
  const {xyz,idx,flow,outward}=mirrorStrip(run,sections,14.5)
  assert.equal(idx.length,(sections.length-1)*6)
  assert.equal(flow.filter(Boolean).length,7*4)
  for(let i=0;i<sections.length-1;i++){
    const offset=i*12
    if(i)assert.deepEqual(xyz.slice(offset-6,offset),xyz.slice(offset,offset+6))
    const [x,,z]=run.pos(sections[i].s,0)
    assert.ok((xyz[offset]-x)*outward[i*8]+(xyz[offset+2]-z)*outward[i*8+1]>0)
    assert.equal(xyz[offset+1],14.5)
    assert.ok(xyz[offset+4]>14.5)
  }
})
