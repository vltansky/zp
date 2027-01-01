import assert from 'node:assert/strict'
import test from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {packedWorld} from './packedWorld.ts'
import {shopDoor,visibleFronts,walls} from '../src/storefronts.ts'

// Street side and distance along it, in metres. See docs/places/summer-retail.md and summer-services.md.
const shops:[number,number,number,string][]=[
  [309260899,0,9.4,'Нова Пошта №7'],
  [310856409,5,5.37,'ПриватБанк'],
  [99858309,2,38.62,'УкрСиббанк'],
  [293584941,0,30.14,'Нова Пошта №22'],
  [378128358,4,17.3,'Ощадбанк'],
  [200241784,7,13.71,'А-Банк'],
  [1498754240,8,58.13,'Platinum Bank'],
  [51014118,1,136,'Сільпо'],
  [6630257,5,6.9,'Брусничка'],
  [424071849,0,24.9,'Брусничка'],
  [105331197,3,65.5,'АТБ'],
  [5674894,5,21.7,'АТБ'],
  [115330952,1,15,'WINETIME'],
  [60908595,0,21,'Вина мира'],
  [-1116646805,3,27,'АТБ-Маркет'],
  [1116646805,0,71.2,'Брусничка'],
  [1116646805,0,113.1,'Продукти'],
  [1116646805,0,157.9,'Лотос'],
  [1116646805,0,171.6,'Аптека низьких цін'],
  [1116646805,0,180.85,'Ощадбанк'],
  [1290863501,1,6.2,'Аптека низьких цін'],
  [338852440,0,2.06,'Аптека низьких цін'],
  [300628703,6,5.44,'Аптека']
]

for(const {world} of [surveyWorld,packedWorld]){
  const input=world===surveyWorld.world?'survey':'packed'
  test('summer shop signs face the documented street and have room at their doors, '+input,()=>{
    for(const [id,edge,at,name] of shops){
      const label=id+' '+name
      const b=world.city.buildings.find(b=>b.id===id)!
      const {a,end,length}=walls(b).find(w=>w.a===b.p[edge])!
      const fronts=visibleFronts(b)!
      const same=[...fronts.values()].flat().filter(s=>s.name===name)
      assert.equal(same.length,1,label)
      const [shop]=same
      assert.ok(fronts.get(a)?.includes(shop),label)
      assert.ok(Math.abs(at-shop.center)<.15,label)
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length,door=shopDoor(shop)
      for(const d of [1.6,2,2.5,3])
        assert.ok(!world.wall(a[0]+door*u-v*d,a[1]+door*v+u*d,.32),label+' blocked at '+d)
    }
  })
}
