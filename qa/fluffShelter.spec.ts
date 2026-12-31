import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {aristokratId,frame,plan,world as pavilion} from '../src/aristokratPlan.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'
import type {Doorway} from '../src/doorways.ts'
import {coversAround,fluffCapacity,fluffHidden,fluffRule,shelterFluff,walkCovers} from '../src/fluffShelter.ts'
import {World} from '../src/geography.ts'
import {roomAt} from '../src/indoors/plan.ts'
import type {MapDetail} from '../src/mapDetail.ts'
import {rows} from '../src/passageRows.ts'
import {platform} from '../src/platforms.ts'
import {club} from '../src/rossiyaPlan.ts'
import {roundHouseId} from '../src/roundGallery.ts'
import {nearbyRoofs,snowRooms} from '../src/snowShelter.ts'
import type {Point} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
const street={inClub:false,y:0}
const middle=(p:readonly Point[]):Point=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]

test('no fluff flies in the café, the lounge, the hangar or on the covered terrace',()=>{
  let count=0
  for(const room of world.rooms.values())for(const {corners,floor,roof} of room.shelters??[]){
    const [x,z]=middle(corners)
    shelterFluff(world,x,z,street)
    assert.ok(fluffHidden(x,floor+.1,z)&&fluffHidden(x,(floor+roof)/2,z),`${x},${z}`)
    count++
  }
  assert.ok(count>=8,String(count))
})

test('no fluff flies in a passage, gallery or pavilion open through a house',()=>{
  let count=0
  for(const b of world.city.buildings){
    const covers=walkCovers(b,world)
    if(courtArches.has(b)||rows.has(b)||b.id===aristokratId||b.id===roundHouseId)assert.ok(covers.length,String(b.id))
    for(const {corners} of covers){
      const [x,z]=middle(corners),y=world.height(x,z)
      shelterFluff(world,x,z,street)
      assert.ok(fluffHidden(x,y+.3,z)&&fluffHidden(x,y+1.6,z),String(b.id))
      count++
    }
  }
  assert.ok(count>50,String(count))
  const b=world.city.buildings.find(b=>b.id===aristokratId)
  assert.ok(b)
  const [x,z]=pavilion(frame(b.p),plan.width/2,-4)
  shelterFluff(world,x,z,street)
  assert.ok(!fluffHidden(x,world.height(x,z)+1.6,z),'before the pavilion')
})

test('every stop shelter and stair cover hides fluff under its roof only',()=>{
  const shelters=new Set<MapDetail>()
  for(const cell of world.cells.values())for(const r of cell.details)
    if((r.portal||r.shelterRoof||r.kind==='shelter'||r.kind==='bus_stop'&&r.stop?.shelter)&&!platform(r.id)?.opening)shelters.add(r)
  assert.ok(shelters.size>200,String(shelters.size))
  for(const r of shelters){
    const [x,z]=r.p[0],y=world.height(x,z)
    shelterFluff(world,x+7,z+6,street)
    assert.ok(fluffHidden(x,y+.3,z)&&fluffHidden(x,y+1.5,z),r.id)
    assert.ok(!fluffHidden(x,y+3.2,z),`${r.id}: above the roof`)
    if(r.portal)assert.ok(fluffHidden(x,y-3,z),`${r.id}: down the stairs`)
  }
})

test('halls, shops and the club hide fluff inside and keep it beyond the glass',()=>{
  const y=world.height(-34,-30)
  shelterFluff(world,-34,-30,street)
  assert.ok(!fluffHidden(-34,y+1.6,-30)&&!fluffHidden(-29,y+.4,-35),'Patriotychna')
  for(const kind of ['stair','shop'] as const){
    const door:Doorway={kind,x:-7.2,z:434.2,y:70.4,nx:.769,nz:.639,span:[-.816,6.134]}
    const room=roomAt(door,()=>door.y,()=>true)
    assert.ok(room)
    const hidden=(e:number)=>fluffHidden(door.x-e*door.nx,room.y+1.5,door.z-e*door.nz)
    const x=door.x-2*door.nx,z=door.z-2*door.nz
    shelterFluff(world,x,z,{room,inClub:true,y:room.y})
    for(const e of [.2,2,room.size.back-.2])assert.ok(hidden(e),`${kind} ${e}`)
    for(const e of [-.5,-4])assert.ok(!hidden(e),`${kind} street ${e}`)
    // Leaving takes the invented room away at once.
    shelterFluff(world,x,z,street)
    assert.ok(!hidden(2),`${kind} closed`)
  }
  const floor=world.ground(...club.landing)
  shelterFluff(world,club.x,club.z,{inClub:true,y:floor})
  assert.ok(fluffHidden(club.x,floor+1.5,club.z))
  assert.ok(!fluffHidden(club.x+club.halfWidth+2,floor+1.5,club.z),'beyond the club window')
})

test('fluff has its own list within the budget and leaves rain and snow alone',()=>{
  nearbyRoofs(world.rooms,280,-350,world)
  const before=[...snowRooms.value]
  shelterFluff(world,-530,-707,street)
  assert.deepEqual([...snowRooms.value],before)
  // Phones guarantee 256 vertex vectors; the roads of the shader take 48.
  assert.ok(fluffCapacity*5<=80)
  const covers=[...world.rooms.values()].flatMap(r=>r.shelters??[]).concat(world.city.buildings.flatMap(b=>walkCovers(b,world)))
  for(const {corners} of covers){
    const [x,z]=middle(corners)
    assert.ok(coversAround(world,x,z).filter(c=>c.distance<10).length<=fluffCapacity,`${x},${z}`)
    shelterFluff(world,x,z,street)
    assert.ok(fluffRule.value[2]>0&&fluffRule.value[2]<=fluffCapacity)
  }
})
