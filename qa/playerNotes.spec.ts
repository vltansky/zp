import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World,distance,inArea,isDrive,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {addedSubstations,bars,cages,mappedSubstations,notesClear,patriotychnaKiosk,tennisGround,tennisTables} from '../src/centre/notesPlan.ts'
import {guidePiers,guideWalls,lockPoint} from '../src/lockPlan.ts'
import type {City,Point} from '../src/types.ts'

const read=(file:string)=>JSON.parse(readFileSync('data/'+file+'.json','utf8'))
const raw=read('city') as City
const world=new World({...raw,details:read('details'),signals:read('signals'),trees:read('trees'),river:read('riverGrade'),shore:read('shore')} as City)
const obstacle=buildLandmarkObstacles(world.city)
const solid=([x,z]:Point,y=world.ground(x,z))=>world.wall(x,z,.3)||!!obstacle(x,z,.3,y)
const gap=([x,z]:Point)=>Math.min(...world.near(x,z).edges.filter(e=>isDrive(e.r)&&!e.r.bridge).map(e=>distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2))

test('no two-way main road has an odd middle lane unless the map says so',()=>{
  const tagged=new Set(raw.roads.filter(r=>r.lanes).map(r=>r.id))
  const main=world.city.roads.filter(r=>/^(trunk|primary|secondary|tertiary)$/.test(r.type)&&!r.oneway&&!tagged.has(r.id))
  assert.deepEqual(main.filter(r=>{const n=r.lanes||Math.round(r.w/3.4);return n>1&&n%2}).map(r=>r.id),[])
  const lanes=(id:number)=>world.city.roads.find(r=>r.id===id)!
  // The street runs onto the bridge without losing a lane.
  assert.equal(lanes(29012440).lanes,lanes(368431594).lanes)
  assert.equal(lanes(29012440).w,lanes(368431594).w)
  assert.deepEqual([lanes(36771912).w,lanes(36771912).lanes],[6.7,2])
})

test('every small mapped substation stands clear of streets and other buildings',()=>{
  const ids=new Set(addedSubstations.map(b=>b.id))
  assert.equal(ids.size,22)
  for(const b of addedSubstations){
    const own=world.city.buildings.filter(o=>o.id===b.id)
    assert.equal(own.length,1,String(b.id))
    const c:Point=[(b.p[0][0]+b.p[2][0])/2,(b.p[0][1]+b.p[2][1])/2]
    assert.ok(solid(c)&&notesClear(...c),b.id+' is solid and free of trees')
    for(const p of b.p)assert.ok(gap(p)>0,`${b.id} on a street ${gap(p)}`)
    for(const o of world.city.buildings)if(o.id!==b.id)
      assert.ok(!o.p.some(q=>inArea(...q,{type:'yard',p:b.p}))&&!b.p.some(q=>inArea(...q,{type:'yard',p:o.p})),`${b.id} touches ${o.id}`)
  }
  for(const id of mappedSubstations)assert.ok(world.city.buildings.some(b=>b.id===id),String(id))
})

test('the yard court has one way in, bars and a hoop; the kiosk keeps off the lane',()=>{
  const court=world.city.details!.find(d=>d.id==='myru/court')!
  assert.equal(court.sport,'basketball')
  let open=0
  for(let i=0;i<4;i++){
    const a=court.p[i],b=court.p[(i+1)%4],n=Math.round(distance(a,b)/.2)
    for(let k=0;k<n;k++)if(!world.wall(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,.3))open++
  }
  assert.ok(open>=3&&open<9,`gate ${open*.2} m`)
  for(const b of bars)assert.ok(inArea(...b.p,{type:'pitch',p:court.p}))
  const kiosk=world.city.details!.find(d=>d.id===patriotychnaKiosk)!
  assert.ok(gap(kiosk.p[0])>1.8&&solid(kiosk.p[0]))
  for(const c of cages)assert.ok(solid(c.p)&&gap(c.p)>1.5&&!world.wet(...c.p),'cage')
})

test('table tennis tables replace the volleyball court and can be walked round',()=>{
  const details=world.city.details!
  assert.ok(!details.some(d=>d.id===tennisGround))
  assert.equal(details.filter(d=>d.id.startsWith('myru/table')).length,tennisTables.length)
  for(const t of tennisTables)assert.ok(solid(t))
  for(let i=1;i<tennisTables.length;i++){
    const [a,b]=[tennisTables[i-1],tennisTables[i]]
    assert.ok(!solid([(a[0]+b[0])/2,(a[1]+b[1])/2]),'room between tables')
  }
})

test('both walls of the lower canal are vertical, level and hold a walker',()=>{
  for(const g of guideWalls)for(const [from,to,top] of g.quays)for(let s=from+2;s<to-2;s+=3){
    // Water at the foot, the full height one step inland: no slope between.
    const foot=lockPoint(g,s,-g.side*1.2),edge=lockPoint(g,s,g.side*.3),deck=lockPoint(g,s,g.side*2.4)
    assert.ok(world.height(...foot)<15,`bank in the canal at ${s}: ${world.height(...foot)}`)
    assert.ok(world.ground(...deck,top)>=top+.1,"walkway")
    assert.ok(world.wall(...edge,.3,undefined,top+.1,true),'open edge')
    for(let t=0;t<g.width;t+=1.1)assert.ok(world.height(...lockPoint(g,s,g.side*t))<top+.1,`ground through the masonry at ${guideWalls.indexOf(g)}:${s},${t.toFixed(1)}: ${world.height(...lockPoint(g,s,g.side*t))} over ${top}`)
  }
  for(const c of world.cells.values())assert.ok(!c.decks?.some(d=>guidePiers.has(d.id)))
})
