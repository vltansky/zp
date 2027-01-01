import test from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle} from '../src/buildingStyle.ts'
import {shopDoor,visibleFronts,walls} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

test('Charivna shops retain the side doors and open to the pavement and parking area',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    for(const id of [200028071,381107273]){
      const b=world.city.buildings.find(b=>b.id===id)!
      if(id===381107273)assert.equal(buildingStyle(b).levels,1)
      const names=[]
      for(const {a,end,length} of walls(b)){
        const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
        for(const s of visibleFronts(b)?.get(a)??[]){
          const x=shopDoor(s)
          names.push(s.name)
          for(const d of [.75,1.5,2.5])assert.ok(!world.wall(a[0]+x*u-d*v,a[1]+x*v+d*u,.32),s.name)
        }
      }
      assert.deepEqual(names.sort(),(id===381107273?
        ['Взуття та сумки','Аптека Благодать','Дрібниці життя','Взуття']:['Амстор','Сільпо']).sort())
    }
    for(let z=260;z<288;z+=.25)assert.ok(!world.wall(9578.76,z,.31))
    for(const [x,z] of [[9617,273],[8282,1176]])assert.ok(!world.wall(x,z,1.35))
  }
})

test('Amstor letters face the parking area at all three distances',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    export function render(building,lod,top){
      const b=batches()
      const owns=buildingHooks.get(building.id).facade({b,building,lod,elevation:()=>0,y:0,bottom:-1,top,ring:building.p.slice().reverse()})
      return {owns,sign:b.sign.positions,finite:[b.plain,b.glass,b.sign].every(buf=>buf.positions.every(Number.isFinite))}
    }`)
  const b=packedWorld.world.city.buildings.find(b=>b.id===200028071)!
  const {rise,levels}=buildingStyle(b)
  assert.ok(rise*levels+.66>6.1)
  for(const lod of [0,1,2]){
    const {owns,sign,finite}=render(b,lod,rise*levels+.66)
    assert.ok(owns&&finite)
    assert.equal(sign.length,12*12)
    for(let i=2;i<sign.length;i+=3)assert.ok(sign[i]<292)
  }
})
