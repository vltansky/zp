import test from 'node:test'
import assert from 'node:assert/strict'
import {inArea} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {foodRow,west,east,inner} from '../src/places/scenery/zavodskaMarket.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

test('Charivna has a one-storey food row and a walkable entrance between the market shops',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const find=(id:number)=>world.city.buildings.find(b=>b.id===id)!
    const food=find(foodRow)
    assert.equal(buildingStyle(food).levels,1)
    assert.equal(food.p.length,20)
    assert.ok(buildingStyle(find(inner)).stall)
    for(const [id,count] of [[foodRow,4],[west,4],[east,2]]){
      const b=find(id),shops=shopfronts.get(b)!
      const {a,end,length}=walls(b).find(w=>w.a===b.p[1])!
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      const list=shops.get(a)!
      assert.equal(list.length,count)
      if(id===foodRow)assert.ok(list.some(s=>s.name==='Шаурма'))
      for(const s of list){
        const along=shopDoor(s)
        for(const d of [.7,1.2,1.8])assert.ok(!world.wall(a[0]+u*along-v*d,a[1]+v*along+u*d,.32),s.name)
      }
    }
    const apron=world.city.areas.find(a=>a.id===west)!
    for(let d=-1;d<13;d+=.25){
      const x=8264.05+d*.557,z=1228.93+d*.831
      assert.ok(inArea(x,z,apron))
      assert.ok(!world.wall(x,z,.35))
    }
    for(const [x,z] of [[8161,1278],[8279,1226]])assert.ok(!world.wall(x,z,1.35))
  }
})
