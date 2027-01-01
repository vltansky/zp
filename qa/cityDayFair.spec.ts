import assert from 'node:assert/strict'
import {test} from 'node:test'
import {asked} from '../src/cityDay/mode.ts'
import {cafes,fairBarriers,gates,grills,lanes,length,openRoads,spot,stalls,stands,type Side} from '../src/cityDay/plan.ts'
import {fairAway} from '../src/cityDay/hint.ts'
import {offers,slideAt,slideTime} from '../src/cityDay/offers.ts'
import {distance,nearest} from '../src/geography.ts'
import {pickSeason} from '../src/season.ts'
import {lanesFor} from '../src/trafficLanes.ts'
import type {Point} from '../src/types.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details','signals','trees').world
const ways={river:226883157,park:57014793}

test('the fair opens only when asked and always in the warm season',()=>{
  assert.equal(asked(''),false)
  assert.equal(asked('?fair'),true)
  assert.equal(pickSeason('?fair','winter'),'summer')
  assert.equal(pickSeason('','winter'),'winter')
})

test('the fair opens by itself in the first half of October only',()=>{
  const day=(month:number,date:number)=>new Date(2027,month-1,date,12)
  for(const date of [1,3,14])assert.ok(asked('',day(10,date)))
  for(const [month,date] of [[9,30],[10,15],[1,1],[12,31]])assert.ok(!asked('',day(month,date)))
  assert.ok(asked('?fair=1',day(1,1)))
  // Whoever picked a season in the menu keeps the ordinary city.
  for(const search of ['?season=winter','?season=summer','?qa'])assert.ok(!asked(search,day(10,3)),search)
  assert.equal(pickSeason('','winter',undefined,true),'summer')
})

test('the fair follows the mapped carriageways',()=>{
  for(const side of ['river','park'] as const)for(let s=0;s<=length[side];s+=20){
    const {x,z}=spot(side,s,0),road=world.city.roads.find(r=>r.id===ways[side])!
    const off=Math.min(...road.p.slice(1).map((b,i)=>distance([x,z],nearest(x,z,road.p[i],b))))
    assert.ok(off<1.6,side+' '+s+' is '+off.toFixed(2)+' m off')
  }
})

test('no car is routed through the fair, and the roads around it stay open',()=>{
  const all=lanesFor(world.city.roads),open=lanesFor(openRoads(world.city.roads))
  const inside=(p:Point)=>(['river','park'] as Side[]).some(side=>{
    for(let s=22;s<length[side]-10;s+=6){const q=spot(side,s,0);if(Math.hypot(q.x-p[0],q.z-p[1])<4)return true}
    return false
  })
  const hits=(lanes:typeof all)=>lanes.filter(l=>[.1,.5,.9].some(t=>inside([l.a[0]+(l.b[0]-l.a[0])*t,l.a[1]+(l.b[1]-l.a[1])*t]))&&Object.values(ways).includes(l.road.id))
  assert.ok(hits(all).length>5)
  assert.deepEqual(hits(open),[])
  assert.ok(open.length>all.length*.97,'closed '+(all.length-open.length)+' of '+all.length)
  // A lane always leads somewhere, so nobody is stranded at the barrier.
  assert.ok(open.every(l=>l.next.length))
})

test('stalls keep clear of each other, of walls and of the water',()=>{
  const boxes=[...stalls.map(s=>({side:s.side,s:s.s,half:s.w/2})),...stands.map(s=>({side:'river' as Side,s:s.s,half:s.half})),
    ...cafes.map(c=>({side:'river' as Side,s:c.s,half:c.size/2}))]
  for(const [i,a] of boxes.entries()){
    const {x,z}=spot(a.side,a.s,3.35)
    assert.ok(!world.wall(x,z,1.2)&&!world.wet(x,z),a.side+' '+a.s)
    for(const b of boxes.slice(i+1))if(a.side===b.side)assert.ok(Math.abs(a.s-b.s)>=a.half+b.half-.02,a.side+' '+a.s+' touches '+b.s)
  }
})

test('the middle of both carriageways stays walkable past the barriers',()=>{
  const solids:[Point,Point,number][]=[]
  fairBarriers((a,b,r)=>solids.push([a,b,r]))
  for(const side of ['river','park'] as const)for(let s=3;s<length[side]-2;s+=1){
    const free=[-3.2,-2.4,-1.6,-1.15,-.8,0,.8,1.35].some(out=>{
      const {x,z}=spot(side,s,out)
      return solids.every(([a,b,r])=>distance([x,z],nearest(x,z,a,b))>r+.34)
    })
    assert.ok(free,side+' is blocked at '+s)
  }
  assert.equal(gates.length,12)
  for(const g of grills)for(const [out] of lanes)assert.ok(Math.abs(g.out-out)>.45,'visitors walk through the grill at '+g.s)
})

test('most stalls offer something, and a visitor can stand where they do',()=>{
  const all=offers()
  assert.ok(all.length>(stalls.length+grills.length)*.8,String(all.length))
  for(const o of all){
    assert.ok(!world.wall(o.x,o.z,.32)&&!world.wet(o.x,o.z))
  }
  assert.ok(all.some(o=>o.balloons))
})

test('the bouncy slide goes up, over and down to the ground without a jump',()=>{
  let before=slideAt(0),top=0
  for(let t=0;t<=slideTime;t+=1/60){
    const at=slideAt(t)
    assert.ok(Math.hypot(at.x-before.x,at.y-before.y,at.z-before.z)<.14,'jump at '+t.toFixed(2))
    top=Math.max(top,at.y);before=at
  }
  assert.ok(top>2.8&&slideAt(slideTime).y===0)
})

test('the hint knows who has come to the embankment',()=>{
  const {x,z}=spot('park',120,2)
  assert.ok(fairAway(x,z)<15)
  assert.ok(fairAway(0,0)>260)
})
