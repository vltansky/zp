import test from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle} from '../src/buildingStyle.ts'
import {footprint,hipShape,massing,parapet} from '../src/massing.ts'
import {gymnasiumId} from '../src/gymnasiumPlan.ts'
import type {Building,City,Point} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const city:City=surveyCity
const byId=(id:number)=>city.buildings.find(b=>b.id===id)!
// A w × d rectangle at the origin.
const box=(w:number,d:number):Point[]=>[[0,0],[w,0],[w,d],[0,d]]
const block=(type:string,w:number,d:number,extra:Partial<Building>={}):Building=>({id:1,type,p:box(w,d),...extra})
const wall=(b:Building)=>{const s=buildingStyle(b);return s.levels*s.rise}

test('school 85 on Osnovna keeps the two painted brick storeys photographed in 2016',()=>{
  const school=byId(1551796994)
  assert.equal(school.number,'120/5')
  const {levels,tint,brick}=buildingStyle(school)
  assert.deepEqual([levels,tint,brick],[2,0xb2d5e2,true])
  assert.equal(buildingStyle(block('school',45,27,{levels:3})).levels,3,'other schools keep mapped floors')
})

test('plan depth separates classroom slabs from shop and market halls',()=>{
  assert.ok(Math.abs(footprint(block('yes',80,14)).depth-14)<.01)
  assert.ok(Math.abs(footprint(block('yes',60,40)).depth-40)<.01)
  assert.equal(Math.round(footprint(block('yes',60,40)).area),2400)
})

test('large public and unknown-use footprints are no longer two-storey boxes',()=>{
  assert.deepEqual(massing(block('school',90,16)),{levels:3,rise:3.44})
  assert.equal(massing(block('school',160,16))!.levels,4)
  assert.equal(massing(block('hospital',60,15))!.levels,4)
  assert.equal(massing(block('hospital',150,15))!.levels,5)
  assert.equal(massing(block('university',70,16))!.levels,4)
  assert.equal(buildingStyle(block('yes',50,14)).levels,3,'unknown-use slab')
  assert.equal(buildingStyle(block('yes',150,14)).levels,4)
  // A deep palace of culture or cinema: two tall storeys, not a residential grid.
  const hall=buildingStyle(block('public',60,45))
  assert.deepEqual([hall.levels,hall.rise],[2,4.8])
  const market=buildingStyle(block('market',160,160))
  assert.ok(market.levels===1&&market.rise>=8,'Krytyi rynok is one high hall')
})

test('a blanket building:levels=1 is not evidence for an institutional slab',()=>{
  assert.equal(buildingStyle(block('yes',88,12.4,{levels:1})).levels,3,'Gymnasium №50 pattern')
  assert.equal(buildingStyle(block('hospital',60,13,{levels:1,name:'Корпус № 1'})).levels,4)
  // Supermarkets, named cafes and malls really are one storey, with a hall ceiling.
  for(const shop of [block('retail',40,25,{levels:1,shop:'supermarket'}),block('yes',40,20,{levels:1,name:'Кафе'})]){
    const s=buildingStyle(shop)
    assert.equal(s.levels,1)
    assert.ok(s.rise>=4.5&&s.rise<=8,'hall ceiling '+s.rise)
  }
  const mall=buildingStyle(byId(199519495))
  assert.equal(mall.levels,1,'City Mall stays tagged single storey')
  assert.ok(mall.rise>=7.5)
  // Tagged two or more storeys and measured heights are kept.
  assert.equal(buildingStyle(block('yes',50,14,{levels:2})).levels,2)
  assert.equal(massing(block('yes',50,14,{height:6})),undefined)
})

test('garages, sheds, kiosks, plant and small or residential buildings are untouched',()=>{
  for(const type of ['garage','garages','shed','kiosk','industrial','warehouse','hut']){
    const s=buildingStyle(block(type,40,20))
    assert.equal(s.levels,1,type)
    assert.equal(s.mass,undefined,type)
    assert.ok(!s.flat,type)
  }
  for(const type of ['yes','house','commercial','school']){
    const s=buildingStyle(block(type,15,12))
    assert.equal(s.mass,undefined,type+' under 350 m²')
    assert.ok(!s.flat,type)
  }
  assert.equal(buildingStyle(block('house',12,10)).levels,1)
  assert.equal(buildingStyle(block('house',16,10)).levels,2)
  assert.equal(buildingStyle(block('yes',12,10)).levels,2)
  assert.equal(buildingStyle(block('yes',15,12)).levels,2)
  assert.equal(buildingStyle(block('apartments',60,12)).levels,5)
  assert.ok(!parapet(block('apartments',60,12)),'homes keep their roofs')
  assert.ok(!parapet(block('church',40,20)),'churches wait for their own archetype')
  // A small house keeps its hipped roof.
  const house=block('house',12,9)
  const s=buildingStyle(house)
  assert.ok(!s.flat&&!s.small&&s.levels<5&&hipShape(house.p))
})

test('large non-residential rectangles get a flat parapet roof instead of a hip',()=>{
  const school=block('school',60,15)
  assert.ok(hipShape(school.p),'narrow enough to have been hipped')
  assert.ok(buildingStyle(school).flat)
  assert.ok(buildingStyle(block('yes',40,20,{levels:3})).flat,'tagged storeys still get a parapet')
  assert.ok(!buildingStyle(block('yes',40,20,{roof:'hipped'})).flat,'roof:shape wins')
  assert.ok(!buildingStyle(block('yes',40,20,{levels:6})).flat,'five storeys and up were never hipped')
})

test('bespoke and measured buildings keep their hand-set storeys',()=>{
  const gym=buildingStyle(byId(gymnasiumId))
  assert.equal(gym.levels,3)
  assert.equal(gym.mass,undefined)
  assert.ok(!gym.flat,'the gymnasium draws its own parapet and risalit')
  // A building=yes home with a heating-register reading keeps that estimate.
  const home=buildingStyle(byId(52500958))
  assert.deepEqual([home.levels,home.estimated,home.mass],[5,5,undefined])
})

test('real flattened places from the gap audit rise to plausible heights',()=>{
  // Magara theatre, BK Metalurhiv, emergency hospital, Krytyi rynok.
  for(const [id,min] of [[127596501,9],[163560005,9],[117092420,12],[89948267,8]] as const){
    const b=byId(id),s=buildingStyle(b)
    assert.ok(wall(b)>=min,`w${id}: ${s.levels} × ${s.rise}`)
    assert.ok(s.flat||!hipShape(b.p),`w${id} keeps no hipped roof`)
  }
})
