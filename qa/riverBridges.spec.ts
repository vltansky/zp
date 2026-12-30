import {spillwaySkyline} from '../src/spillwaySkyline.ts'
import {packedWorld} from './packedWorld.ts'
import {appendHalls} from '../src/powerhouseSkyline.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {archRailPaint,railPaint} from '../src/bridgePlan.ts'
import {modernPlans,modernSilhouette} from '../src/modernSpanPlan.ts'
import {damSilhouette,spillwayFace} from '../src/damSilhouette.ts'
import {spillwaySections,spillwayWay} from '../src/dniproHesPlan.ts'
import {skylineVisible,spanDetail,spanSilhouette} from '../src/spanSilhouette.ts'
import {streetFittings} from '../src/streetFittings.ts'
import {distance,nearest} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'

const {world:w}=packedWorld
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
  const gates=spillwayFace(w)
  assert.equal(gates.length,47)
  assert.ok(parts.every(({p,q,h,width})=>[...p,...q,h,width].every(Number.isFinite)&&h>0&&width>0))
  for(const [i,{left,right}] of gates.entries()){
    assert.deepEqual(left[3],run.pos(sections[i].s,-2.8,42.25-run.top(sections[i].s)))
    assert.deepEqual(right[3],run.pos(sections[i+1].s,-2.8,42.25-run.top(sections[i+1].s)))
  }
  const reach=gates.map(({left})=>Math.hypot(left[3][0]+2377,left[3][2]+576))
  assert.ok(Math.min(...reach)<1580&&Math.max(...reach)>1580)
})

test('the horizon covers both beam decks and the cable span without a second street deck',()=>{
  const plans=modernPlans(w)
  assert.equal(plans.length,3)
  for(const {spine,cable} of plans){
    const [x,z]=cable?[-2377,-576]:[-3578,2385.1]
    assert.equal(spanDetail(spine.distTo(x,z).d),'silhouette')
    const parts=modernSilhouette(spine,cable,w.height)
    assert.ok(parts.every(({p,q,h,width})=>[...p,...q,h,width].every(Number.isFinite)&&h>0&&width>0))
    assert.ok(parts.some(({p})=>p[1]<14.5))
    assert.ok(parts.some(({q})=>q[1]>160)===cable)
    for(const {start,end} of spine.segments){
      const [a,,b]=spine.pos(start,0),[u,,v]=spine.pos(end,0)
      assert.ok(parts.some(({p,q})=>p[0]===a&&p[2]===b&&q[0]===u&&q[2]===v))
    }
  }
})

test('far spillway has a continuous face from the wet apron to the road and seven lifted gates',()=>{
  const rows=spillwayFace(w)
  assert.equal(rows.length,47)
  assert.equal(rows.filter(b=>b.flow).length,7)
  for(const [i,row] of rows.entries()){
    if(i)assert.deepEqual(row.left,rows[i-1].right)
    for(const side of [row.left,row.right]){
      assert.ok(side[0][1]<14.5&&side.at(-1)![1]>49)
      for(let j=1;j<side.length;j++)assert.ok(side[j][1]>side[j-1][1])
    }
  }
})

test('the skyline supports the far end of a crossing before its centre changes level',()=>{
  assert.equal(skylineVisible(890,530),true,'spillway at the northern rocks')
  assert.equal(skylineVisible(430,390),true,'only the far end needs the skyline')
  assert.equal(skylineVisible(240,300),false,'the street owns the entire span')
  assert.equal(skylineVisible(3900,200),false)
})

test('horizon gantries stand on the elevated twin rails without short duplicate frames',()=>{
  const run=w.damCrossings.get(spillwayWay)!
  const parts=damSilhouette(w)
  const legs=parts.filter(({p,q})=>p[0]===q[0]&&p[2]===q[2]&&q[1]-p[1]>10)
  assert.equal(legs.length,8)
  for(const station of [233,787]){
    const [x,y,z]=run.pos(station,run.profile.half+6)
    const tower=legs.filter(({p})=>Math.hypot(p[0]-x,p[2]-z)<8)
    assert.equal(tower.length,4)
    for(const {p,q} of tower){
      assert.ok(Math.abs(p[1]-y-6.9)<.01)
      assert.ok(Math.abs(q[1]-y-39.1)<.01)
    }
  }
  const sections=spillwaySections(run)
  for(const {s} of sections.slice(0,-1))for(const offset of [1.2,10.8]){
    const [x,y,z]=run.pos(s,run.profile.half+offset,4.96)
    assert.ok(parts.some(({p,h})=>Math.hypot(p[0]-x,p[1]-y,p[2]-z)<.01&&h>1.8))
  }
})

test('western roof monitor and eastern intake terrace survive the skyline handoff',()=>{
  const parts=damSilhouette(w)
  const run=w.damCrossings.get(spillwayWay)!
  const monitor=parts.find(({p,q})=>Math.abs(p[1]-45.1)<.01&&Math.abs(Math.hypot(p[0]-q[0],p[2]-q[2])-161)<.01)
  assert.ok(monitor)
  assert.ok(parts.some(({p,h})=>Math.abs(p[1]-43.55)<.01&&h===2.8))
  for(let s=42;s<394;s+=16){
    const [x,,z]=run.pos(s,-23.5)
    assert.ok(parts.some(({p,h,width})=>Math.hypot(p[0]-x,p[2]-z)<.01&&h>30&&width===32))
  }
})

test('both halls keep uninterrupted glass from sill to lintel with a separate coping',()=>{
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[]
  appendHalls(w,xyz,uv,indices)
  assert.equal(xyz.length,uv.length)
  assert.equal(indices.length,xyz.length/36*30+(xyz.length/36-4)*3)
  assert.ok(indices.every(i=>i>=0&&i<xyz.length/3))
  for(const [kind,sill,top,roof] of [[-1,24.9,38.6,42.79],[-2,24.5,34.6,38.19]]){
    let bays=0
    for(let i=0;i<xyz.length;i+=36){
      if(uv[i+2]!==kind)continue
      bays+=uv[i+15]
      for(const [k,y] of [[2,sill],[3,top],[5,roof]]){
        assert.ok(Math.abs(xyz[i+6*k+1]-y)<.001)
        assert.equal(uv[i+6*k+3],uv[i+15])
      }
    }
    assert.ok(bays>=20)
  }
})

test('each distant bay receives light from its downstream side along the curve',()=>{
  const mesh=spillwaySkyline(w,{},'')
  const facing=mesh.geometry.getAttribute('downstream')
  assert.ok(facing)
  assert.equal(facing.count,mesh.geometry.getAttribute('position').count)
  let vertex=0
  for(const {left,right} of spillwayFace(w)){
    const x=facing.getX(vertex),z=facing.getY(vertex)
    assert.ok(Math.abs(Math.hypot(x,z)-1)<1e-6)
    assert.ok(Math.abs(x*(right[3][0]-left[3][0])+z*(right[3][2]-left[3][2]))<1e-5)
    assert.ok(x*(left[0][0]-left[3][0])+z*(left[0][2]-left[3][2])>0)
    for(let i=0;i<2*left.length;i++,vertex++){
      assert.equal(facing.getX(vertex),x)
      assert.equal(facing.getY(vertex),z)
    }
  }
  assert.ok(facing.getX(0)<-.9&&facing.getY(vertex-1)>.9)
})

test('a separately mapped sidewalk joins the shared deck, clear of the railing in both directions',()=>{
  const sidewalks=w.city.roads.filter(r=>r.bridge&&r.type==='footway'&&w.riverBridges.has(r.id))
  assert.deepEqual(sidewalks.map(r=>r.id),[553319425])
  const walker=new Player(w)
  for(const r of sidewalks){
    const run=w.riverBridges.get(r.id)!
    const approach=w.city.roads.find(o=>!o.bridge&&o.type==='footway'&&
      o.p.some(([x,z])=>x===r.p[0][0]&&z===r.p[0][1]))
    assert.equal(approach?.id,426007142)
    const path=[approach!.p[1],...r.p]
    for(const line of [path,path.slice().reverse()]){
      walker.y=w.ground(...line[0])
      for(let i=1;i<line.length;i++){
        const [a,b]=line[i-1],[c,d]=line[i],steps=Math.ceil(Math.hypot(c-a,d-b)/.15)
        for(let j=1;j<=steps;j++){
          const x=a+(c-a)*j/steps,z=b+(d-b)*j/steps
          const h=w.ground(x,z,walker.y),{s,t}=run.locate(x,z)
          assert.ok(Math.abs(h-walker.y)<.32,`step ${i} at ${s},${t}`)
          walker.y=h
          assert.ok(!w.wet(x,z,h)&&walker.free(x,z,false),`walk at ${s},${t}`)
          if(s>.1&&s<run.length-.1){
            assert.ok(Math.abs(t)>run.profile.curb&&Math.abs(t)<run.profile.half-.5)
            assert.ok(Math.abs(h-run.top(s)-.145)<.03)
          }
        }
      }
    }
  }
})

test('a shorter bridge approach does not restart bench spacing across the island',()=>{
  const walk=w.city.roads.find(r=>r.id===426007142)!
  // The first seat follows the realigned path. The next one stays beyond the first bend.
  for(const [seed,x,z] of [[426007142,-3521.686,-1168.403],[426007143,-3511.296,-1117.659]]){
    const seat=streetFittings(w,w.near(x,z)).find(f=>f.kind==='seat'&&f.seed===seed)
    assert.ok(seat&&Math.hypot(seat.x-x,seat.z-z)<.01,String(seed))
    assert.ok(walk.p.slice(1).every((b,i)=>distance([x,z],nearest(x,z,walk.p[i],b))>walk.w/2+1))
  }
})

test('distant floodlights follow the same continuous bay coordinates as the water reflection',()=>{
  const mesh=spillwaySkyline(w,{},'')
  const bays=mesh.geometry.getAttribute('lightBay')
  assert.ok(bays)
  let vertex=0,index=0
  for(const {left} of spillwayFace(w)){
    for(const _point of left){
      assert.equal(bays.getX(vertex++),index)
      assert.equal(bays.getX(vertex++),index+1)
    }
    index++
  }
  assert.equal(index,47)
  for(;vertex<bays.count;vertex++)assert.equal(bays.getX(vertex),-1)
})

test('Khortytsia sees both rows of lights and water reflections across the station',async()=>{
  const {stationLights}=await import('../src/stationLights.ts')
  const lights=stationLights(w)
  for(const run of w.damCrossings.values()){
    for(const s of run.masts()){
      assert.ok(lights.some(l=>l.kind==='mast'&&l.point.every((v,i)=>v===run.bulb(s)[i])))
    }
  }
  assert.equal(lights.filter(l=>l.kind==='deck').length,48)
  // Four river-facing walls, in outline order from the lower end.
  assert.equal(lights.filter(l=>l.kind==='east').length,6+6+8+4)
  assert.equal(lights.filter(l=>l.kind==='west').length,11)
  for(const kind of ['west','east','gate']){
    const row=lights.filter(l=>l.kind===kind)
    assert.ok(row.length>=10)
    assert.ok(row.every(l=>l.reflection>0))
    assert.ok(row.some(l=>Math.hypot(l.point[0]+2935,l.point[2]+1419)>1000))
  }
})
