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

test('twin doors face two walkable landings with gradual ramps back to the central path',()=>{
  const face=city.buildings.find(b=>b.id===festivalId)!.p
  const [x,z]=face[0],dx=face[3][0]-x,dz=face[3][1]-z,len=Math.hypot(dx,dz)
  const at=(u:number,d:number):[number,number]=>[x+dx*(.5+u/len)-dz*d/len,z+dz*(.5+u/len)+dx*d/len]
  for(const side of [-1,1]){
    const door=at(22.5*side,1)
    assert.ok(world.ground(...door)-world.height(...door)>.38)
    const center=at(0,1)
    assert.equal(world.ground(...center),world.height(...center))
    let h=world.ground(...door)
    for(let i=0;i<=155;i++){
      const q=at((22.5-i*.125)*side,1)
      const y=world.ground(...q)
      assert.ok(Math.abs(y-h)<.032)
      assert.ok(!world.wall(...q,.29))
      h=y
    }
    const apron=at(22.5*side,6)
    assert.equal(world.ground(...apron),world.height(...apron))
  }
})

test('raised planters are solid but the paved centre and outer walks stay open',()=>{
  for(const u of [-47,38]){
    const at=(x:number,z:number)=>world.wall(2265.835+.777*x-.629*z,1170.165+.629*x+.777*z,.3)
    assert.ok(at(u,37))
    assert.ok(at(u+6.2,37))
    assert.ok(!at(u,42.5))
    assert.ok(!at(0,37))
  }
})
