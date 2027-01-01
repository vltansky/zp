import assert from 'node:assert/strict'
import {test} from 'node:test'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import {shopPaving} from '../src/shopPaving.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

for(const [source,{world}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  test(source+' Rustavi 1-А keeps two pharmacies and the corner entrance faces the street',()=>{
    const b=world.city.buildings.find(b=>b.id===310856407)!
    const old=world.city.buildings.find(b=>b.id===310856415)!
    const node=4274166892
    assert.equal(world.city.items.filter(i=>i.node===node).length,1)
    const {a,end,length}=walls(b).find(w=>w.a===b.p[5]&&w.end===b.p[4])!
    const row=shopfronts.get(b)!.get(a)!
    const sign=row.find(s=>'node' in s.source&&s.source.node===node)!
    assert.equal(sign.name,'Аптека Благодать')
    assert.ok(length-sign.center<3&&length-sign.center>sign.width/2)
    assert.ok(row.some(s=>'node' in s.source&&s.source.node===4274273091&&s.name==='Аптека'))
    assert.ok(![...shopfronts.get(old)?.values()??[]].flat().some(s=>'node' in s.source&&s.source.node===node))
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length,door=shopDoor(sign)
    assert.ok(-v>.96)
    assert.ok(shopPaving(world,b).some(p=>p.link?.source===node))
    for(let t=.6;t<=10;t+=.2){
      const x=a[0]+door*u-t*v,z=a[1]+door*v+t*u
      assert.ok(!world.wall(x,z,.28),String(t))
    }
  })
}
