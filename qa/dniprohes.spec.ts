import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance} from '../src/geography.ts'
import {damRailPaint,damWalkRise,forebayWay,lockWay,spillwaySections,spillwayWay} from '../src/dniproHesPlan.ts'
import {footPaths} from '../src/footPaths.ts'
import {Player} from '../src/motion.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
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
      for(let s=e.start+3;s<e.end-3;s+=9){
        for(const [side,yaw] of [[-1,heading],[1,heading+Math.PI]]){
          const [x,y,z]=run.pos(s,side*2.6)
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
    const edges=footPaths(w,[x,z],60).filter(e=>e.chain?.some(p=>p.len>20))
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

test('only the reservoir rail around the western stele has the five painted stretches',()=>{
  const colours:number[]=[]
  for(const id of ways){
    const run=w.damCrossings.get(id)!
    for(const e of run.segments){
      const count=Math.ceil(e.len/8.08)
      for(let i=0;i<count;i++){
        const s=e.start+(i+.5)*e.len/count
        assert.equal(damRailPaint(run,-1,s),undefined)
        const paint=damRailPaint(run,1,s)
        assert.equal(!!paint,id===spillwayWay?s>=839:id===forebayWay&&s<48)
        if(!paint)continue
        if(colours.at(-1)!==paint)colours.push(paint)
        const [x,,z]=run.walk(s,1),[a,,b]=run.pos(s,run.profile.half-.09)
        assert.ok(player.free(x,z,false)&&!player.free(a,b,false))
      }
    }
  }
  assert.deepEqual(colours,[0xf4c123,0x198fc2,0xf4c123,0x198fc2,0xf4c123])
})
