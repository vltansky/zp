import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {frontCourt,circusId,festivalId} from '../src/civicPlan.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)

test('the two open forecourts face their mapped entrances and leave side vegetation intact',()=>{
  for(const [id,i] of [[circusId,21],[festivalId,3]]){
    const p=city.buildings.find(b=>b.id===id)!.p
    const ux=p[i][0]-p[0][0],uz=p[i][1]-p[0][1],w=Math.hypot(ux,uz)
    assert.ok(w>(id===circusId?52:102))
    for(const t of [.34,.50,.66]){
      for(let d=id===circusId?6:2;d<40;d+=2){
        const x=p[0][0]+ux*t-uz/w*d,z=p[0][1]+uz*t+ux/w*d
        assert.ok(frontCourt(x,z))
        assert.ok(!world.wall(x,z,.32))
      }
    }
    assert.ok(!frontCourt(p[0][0]-ux*.55,p[0][1]-uz*.55))
  }
})
test('both landmarks have unblocked street and close views',()=>{
  const poses=JSON.parse(readFileSync(new URL('./centerViews.json',import.meta.url),'utf8'))
  for(const {x,z} of poses)assert.ok(!world.wall(x,z,.32)&&!world.wet(x,z))
})
