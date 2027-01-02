import assert from 'node:assert/strict'
import {test} from 'node:test'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {distance} from '../src/geography.ts'
import {givers} from '../src/games/givers.ts'
import {courses} from '../src/games/race.ts'
import {arenaSide,marks,places,spotAt,spots} from '../src/games/spots.ts'
import {start} from '../src/games/taxi.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const at=(id:string)=>spots.find(s=>s.id===id)!
const all=(o:Partial<Parameters<typeof marks>[0]>={})=>marks({open:()=>true,givers:[],done:()=>false,shift:()=>false,picked(){},modes:[],...o})

test('a mark stands where its game begins',()=>{
  assert.deepEqual(at('cabs').p,start)
  assert.deepEqual(at('cup').p,courses.at(-1)!.path[0])
  assert.deepEqual(at('lap').p,courses[0].path[0])
})
test('every spot can be reached on foot, and the button shows where the player ends up',()=>{
  for(const s of spots){
    const walk=arrivalSpot(world,s.p,false)
    assert.ok(walk,s.id+' has a free pavement')
    const gone=distance([walk.x,walk.z],s.p)
    if(s.for!=='driver')assert.ok(gone<=s.reach,s.id+': '+gone.toFixed(0)+' m from the pavement')
    assert.ok(arrivalSpot(world,s.p,true),s.id+' has a free lane')
  }
  assert.ok(arrivalSpot(world,arenaSide,false))
})
test('buttons of two places never compete',()=>{
  for(const a of spots)for(const b of spots)if(a!==b)assert.ok(distance(a.p,b.p)>a.reach+b.reach,a.id+' and '+b.id)
})
test('the button waits for a slow driver, and a game that cannot start has neither button nor mark',()=>{
  const here=([x,z]:Point,drive:boolean,speed=0)=>({player:{x,z,drive,speed}}),yes=()=>true
  assert.equal(spotAt(here(at('lap').p,true,5),yes)?.id,'lap');assert.equal(spotAt(here(at('lap').p,true,20),yes),undefined);assert.equal(spotAt(here(at('lap').p,false),yes),undefined)
  assert.equal(spotAt(here(at('cabs').p,false),yes)?.id,'cabs');assert.equal(spotAt(here(at('meet').p,true,20),yes)?.id,'meet')
  const offline=(id:string)=>id!=='checkpoints'
  assert.equal(spotAt(here(at('checkpoints').p,false),offline),undefined)
  assert.equal(all({open:offline}).length,spots.length-1)
})
test('modes share one mark with the names this player may see, and finished people stay on the map',()=>{
  const names=(o?:Parameters<typeof all>[0])=>all(o).map(m=>m.who)
  assert.equal(names().length,spots.length)
  assert.ok(names({modes:['5 на 5']}).includes('5 на 5'))
  const sam=givers.find(g=>g.tasks.includes('shift-1'))!,list=all({givers,done:g=>g===sam||g===givers[2],shift:g=>g===sam,modes:['А','Б']})
  assert.equal(list.length,spots.length+3);assert.ok(list.some(m=>m.who==='А · Б'));assert.ok(list.some(m=>m.who==='Вільна зміна'&&m.p===sam.p))
  const rows=places(list)
  assert.equal(rows[0].name,'Коло на час');assert.match(rows.at(-1)!.name,/^Завдання · /)
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);assert.ok(rows.every(r=>r.note&&r.id.startsWith('poi/')))
})
