import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {spillwaySections,spillwayWay} from '../src/dniproHesPlan.ts'
import {Player} from '../src/motion.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const player=new Player(w)
const ways=[810577360,368431594,368431593]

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
          const [u,,v]=run.pos(s,side*(run.profile.half-.57))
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
