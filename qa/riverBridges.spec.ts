import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {archRailPaint,railPaint} from '../src/bridgePlan.ts'
import {damSilhouette} from '../src/damSilhouette.ts'
import {spillwaySections,spillwayWay} from '../src/dniproHesPlan.ts'
import {spanDetail,spanSilhouette} from '../src/spanSilhouette.ts'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const player=new Player(w)
const deck=(d:number):Point=>[-3578.78+26.30*.5-.9654*d,-1385.08+97.42*.5+.2606*d]

test('the southern Turplyazh view keeps the Old Dnipro arch when the detailed span streams out',()=>{
  const c=w.riverBridges.get(29499474)!
  const {s,t}=c.locate(-3578,2385.1)
  assert.ok(s>0&&s<c.length)
  assert.equal(spanDetail(Math.abs(t)),'silhouette')
  assert.equal(spanDetail(1049.99),'full')
  assert.equal(spanDetail(1050),'silhouette')
  assert.equal(spanDetail(2850),'silhouette')
  assert.equal(spanDetail(3500),'hidden')
})

test('distant spans retain all six open arches, both banks and the upper railway',()=>{
  for(const c of new Set(w.riverBridges.values())){
    const {first,count,span}=c.profile
    const beams=spanSilhouette(c,w.height)
    assert.ok(beams.length<260)
    for(const {p,q,h,width} of beams){
      assert.ok([...p,...q,h,width].every(Number.isFinite))
      assert.ok(width>0&&h>0)
    }
    const ends=beams.flatMap(({p,q})=>[p,q])
    for(const s of [0,c.length]){
      assert.ok(ends.some(p=>Math.abs(c.locate(p[0],p[2]).s-s)<.1&&Math.abs(p[1]-c.top(s))<1))
      assert.equal(ends.some(p=>Math.abs(c.locate(p[0],p[2]).s-s)<.1&&Math.abs(p[1]-c.railTop(s))<1),!c.steel)
    }
    for(let k=0;k<count;k++){
      const station=first+k*span
      const bottom=(s:number)=>Math.min(...ends.filter(p=>Math.abs(c.locate(p[0],p[2]).s-s)<.1).map(p=>p[1]))
      assert.ok(bottom(station)<15&&bottom(station+span)<15)
      const mid=station+span/2
      assert.ok(Math.abs(c.top(mid)-bottom(mid)-(c.steel?3.04:3.32))<.01)
    }
  }
})

test('the mapped sidewalk is carried by the same steel deck, including the strip between ways',()=>{
  const top=w.ground(...deck(0))
  for(let i=-12;i<=6;i+=.25){
    const p=deck(i)
    assert.ok(!w.wet(...p),'open water across deck at '+i)
    assert.ok(Math.abs(w.ground(...p)-top)<.23,'separate grade at '+i)
  }
})

test('the steel parapet keeps walkers on the sidewalk and cars inside the curb',()=>{
  player.y=w.ground(...deck(0))
  assert.ok(player.free(...deck(-11),false))
  assert.ok(!player.free(...deck(-12.57),false))
  assert.ok(!player.free(...deck(-11),true,2.88))
  assert.ok(player.free(...deck(2),true,2.88))
  assert.ok(w.wet(...deck(-14)))
})

test('the bank under a span is neither lifted to the deck nor fenced by its rails',()=>{
  // Way 973606348 passes under First Preobrazhensky Bridge, 20 m below it.
  const from:Point=[-1682,404.86],to:Point=[-1698,381.89]
  player.drive=false
  player.x=from[0];player.z=from[1];player.y=w.height(...from)
  player.yaw=Math.atan2(to[0]-from[0],from[1]-to[1])
  for(let t=0;t<9;t+=1/60){
    player.tick(1/60,1,0,true,false,false)
    assert.ok(Math.abs(player.y-w.height(player.x,player.z))<.3,'left the bank at '+[player.x,player.z])
  }
  assert.ok(player.z<to[1]+2,'stopped at '+[player.x,player.z])
  // The river below the same deck still drowns, the deck above it is dry.
  const run=w.riverBridges.get(57016216)!,[x,y,z]=run.pos(run.length/2,0)
  assert.ok(!w.wet(x,z)&&!w.wet(x,z,y)&&w.wet(x,z,w.height(x,z)))
})

test('the upper railway does not grant water access outside the lower deck',()=>{
  const x=(-2501.28-2723.89)/2,z=(3169.25+3421.7)/2
  assert.ok(w.wet(x-6.1*.75,z-6.1*.6614))
})

test('no rock below a span blocks either continuous walking route',()=>{
  for(const c of new Set(w.riverBridges.values())){
    for(const side of [-1,1]){
      const offset=side*(c.steel?8.93:5.11)
      let previous=c.top(1)
      for(let s=1;s<c.length-1;s+=.3){
        const [x,,z]=c.pos(s,offset)
        player.y=previous
        assert.ok(player.free(x,z,false),c.road.id+' blocked at '+s+' along '+offset)
        const y=w.ground(x,z)
        assert.ok(Math.abs(previous-y)<.22)
        previous=y
      }
    }
  }
})

test('bridge geometry and vehicle sampling use the same centreline through every curve',()=>{
  const runs=new Set(w.riverBridges.values())
  assert.equal(runs.size,3)
  assert.equal([...runs].reduce((sum,c)=>sum+c.profile.count,0),6)
  for(const c of runs){
    const {first,count,span}=c.profile
    assert.ok(first>0&&first+count*span<c.length)
    for(const e of c.segments)for(let s=e.start+1;s<e.end-1;s+=1.3){
      for(const side of [-1,1]){
        const [x,y,z]=c.pos(s,side*1.78)
        player.y=y
        assert.ok(player.free(x,z,true,Math.atan2(e.u,-e.v)))
        assert.ok(Math.abs(y-w.ground(x,z))<.105)
      }
    }
  }
})

test('the steel lamp bases and concrete pier towers are solid along a walkway',()=>{
  const steel=w.riverBridges.get(31099264)!
  const [x,,z]=steel.pos(116,9.66)
  assert.ok(!player.free(x,z,false))
  const east=w.riverBridges.get(57016216)!
  const [a,,b]=east.pos(east.profile.first+140,3.98)
  assert.ok(!player.free(a,b,false))
})

test('the Arch Bridge railing changes colour at the lamps, in opposite order on the two sides',()=>{
  // August 2016 panoramas beside the posts at 116 m and 285 m.
  const {blue,yellow}=railPaint
  assert.deepEqual(([[112,1],[120,1],[112,-1],[120,-1],[282,-1],[288,-1]] as const).map(([s,side])=>archRailPaint(s,side)),
    [yellow,blue,blue,yellow,yellow,blue])
})

test('all six landings meet the road and walkway without a bank cutting through the asphalt',()=>{
  for(const c of new Set(w.riverBridges.values())){
    for(const s of [0,c.length]){
      for(const side of [-.9,-.5,0,.5,.9]){
        const [x,y,z]=c.pos(s,side*c.profile.half)
        const error=y-w.height(x,z)
        assert.ok(error>-.025&&error<.25,c.road.id+' approach offset '+error)
      }
    }
  }
})

test('both lanes meet all six river landings without a step or a spike in the ramp',()=>{
  const runs=new Set(w.riverBridges.values())
  assert.equal(runs.size,3)
  const failures:string[]=[]
  for(const c of runs)for(const dir of [-1,1])for(const offset of [-1.5,0,1.5]){
    let last:number|undefined,peak=0
    // At 43.2 km/h each sample is one 60 Hz frame. Include the adjacent
    // road and its short overpasses, not just the main bridge centreline.
    for(let i=-240;i<=10;i++){
      const s=(dir===1?0:c.length)+dir*i*.2
      const [x,,z]=c.pos(s,offset)
      const y=w.ground(x,z,undefined,true)
      if(last!==undefined)peak=Math.max(peak,Math.abs(y-last))
      last=y
    }
    if(peak>=.10)failures.push([c.road.id,dir,offset,peak.toFixed(3)].join('/'))
  }
  assert.deepEqual(failures,[])
})

test('the upper railway has its own floor and parapets above both roadways',()=>{
  for(const id of [57016216,29499474]){
    const span=w.riverBridges.get(id)!
    for(const side of [-1,1]){
      const p=new Player(w)
      for(let s=1;s<span.length-1;s+=1.25){
        const [x,y,z]=span.pos(s,side*3.98)
        p.y=y+7.54
        assert.ok(Math.abs(w.ground(x,z,p.y,true)-p.y)<.1)
        assert.ok(p.free(x,z,false),'upright blocks upper deck at '+s)
        const [a,,b]=span.pos(s,side*5.7)
        assert.ok(!p.free(a,b,false),'open upper railing at '+s)
      }
    }
  }
})

test('the far dam follows all 47 surveyed bays across the camera clipping distance',()=>{
  const run=w.damCrossings.get(spillwayWay)!
  const sections=spillwaySections(run)
  const parts=damSilhouette(w)
  const gates=parts.filter(b=>b.color===0x333c40)
  assert.equal(gates.length,47)
  assert.ok(parts.every(({p,q,h,width})=>[...p,...q,h,width].every(Number.isFinite)&&h>0&&width>0))
  for(const [i,{p,q}] of gates.entries()){
    assert.deepEqual(p,run.pos(sections[i].s,-4,46-run.top(sections[i].s)))
    assert.deepEqual(q,run.pos(sections[i+1].s,-4,46-run.top(sections[i+1].s)))
  }
  const reach=gates.map(({p})=>Math.hypot(p[0]+2377,p[2]+576))
  assert.ok(Math.min(...reach)<1580&&Math.max(...reach)>1580)
})
