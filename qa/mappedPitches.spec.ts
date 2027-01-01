import assert from 'node:assert/strict'
import {test} from 'node:test'
import {inArea} from '../src/geography.ts'
import {withMappedPitches} from '../src/mappedPitches.ts'
import {drawPlay} from '../src/detailPlay.ts'
import type {Batch} from '../src/street.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'
import {surveyWith} from './surveyWith.ts'

const city:City=surveyCity
const details=surveyWith('details').city.details!
const known=new Set(details.map((d:{id:string})=>d.id))
const added=withMappedPitches({...city,details}).details!.filter(d=>d.kind==='pitch'&&d.sport&&!known.has(d.id)&&!d.id.startsWith('myru/'))
const world=surveyWith('details').world

test('every mapped ground with a known sport gets its equipment once',()=>{
  assert.equal(added.length,18)
  const pitches=world.city.details!.filter(d=>d.kind==='pitch'&&d.sport)
  for(const d of added){
    const x=d.p.reduce((s,p)=>s+p[0],0)/d.p.length,z=d.p.reduce((s,p)=>s+p[1],0)/d.p.length
    assert.ok(!world.wall(x,z,.5),d.id+' centre')
    assert.equal(pitches.filter(o=>inArea(x,z,{type:'pitch',p:o.p})).length,1,d.id+' overlaps another ground')
    let parts=0
    const batch={rod(){parts++},block(){parts++},stamp(){parts++},shadow(){}} as unknown as Batch
    drawPlay(batch,d,world.height,0)
    assert.ok(parts>20,d.id+' draws nothing')
  }
})

test('the lyceum football field has a net with an open gate',()=>{
  const field=added.find(d=>d.id==='osm/w138219145')!
  assert.equal(field.sport,'soccer')
  assert.ok(world.wall(63,-74.9,.2),'net on the long side')
  assert.ok(!world.wall(75.2,-81.7,.35),'gate')
  assert.ok(!world.wall(68.4,-87.4,.5))
})

test('Avramenka 16 uses the existing asphalt court west of the player',()=>{
  const pitch=added.find(d=>d.id==='osm/w429936390')!
  assert.equal(pitch.sport,'soccer;basketball')
  assert.equal(pitch.surface,'asphalt')
  assert.ok(inArea(9211,-413,{type:'pitch',p:pitch.p}))
  assert.ok(!world.wall(9242,-414,.5))
})
