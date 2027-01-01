import assert from 'node:assert/strict'
import test from 'node:test'
import {distSegSq,inArea,inside} from '../src/planar.ts'
import {nearStem} from '../src/stemClearance.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {arcade,rows,withZvenyhorodskaMarket} from '../src/places/scenery/zvenyhorodskaMarket.ts'
import {depth,shades} from '../src/places/entrances/zvenyhorodskaMarket.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world as survey} from './passageGeometry.mjs'

for(const [source,w] of [['packed',packedWorld.world],['survey',survey]] as const){
  test('Zvenyhorodska market leaves the aisles and street clear in '+source,()=>{
    const city=w.city
    assert.equal(withZvenyhorodskaMarket(city),city)
    const shop=city.buildings.find(b=>b.id===224731739)!
    const apron=city.areas.filter(a=>a.id===-arcade)
    assert.equal(apron.length,1)
    const poplars=packedWorld.world.city.trees?.rows?.find(r=>r.id===arcade)
    assert.equal(poplars?.stems.length,4)
    for(const [x,z] of poplars!.stems){
      assert.ok(inside(x,z,apron[0].p)&&!inArea(x,z,apron[0]))
      assert.ok(!w.wall(x,z,1))
    }
    const road=city.roads.find(r=>r.id===213770702)!
    assert.equal(rows.length,21)
    const ids=new Set(rows.map(r=>r.building.id))
    assert.equal(city.buildings.filter(b=>ids.has(b.id)).length,21)
    for(const {building:b,at,half,length} of rows){
      for(const [x,z] of b.p){
        assert.ok(inside(x,z,apron[0].p),String([b.id,x,z]))
        assert.ok(!inside(x,z,shop.p))
        for(let i=1;i<road.p.length;i++)
          assert.ok(distSegSq(x,z,road.p[i-1],road.p[i])>(road.w/2+2)**2)
      }
      for(let s=.2;s<length;s+=.5)for(let d=-half;d<half;d+=.5)
        assert.ok(!nearStem(w,...at(s,d),.8))
      for(const side of [-1,1]){
        assert.ok(w.wall(...at(length/2,side*(half-.3)),.32,undefined,true))
        assert.ok(!w.wall(...at(length/2,side*(half+1)),.32,undefined,true))
      }
    }
    const vault=rows[0],front=rows[6]
    for(let s=-1;s<=vault.length+1;s+=.25){
      assert.ok(!w.wall(...vault.at(s,0),.32,undefined,true))
      assert.ok(w.wall(...vault.at(s,0),1.15,undefined,true))
    }
    for(const [x] of shades)
      assert.ok(w.wall(...front.at(front.length/2+x,front.half+depth),.32,undefined,true))
    for(let i=0;i<47;i++)
      assert.ok(!w.wall(-7013+i*.21,-3579-i,.32,undefined,true),String(i))
  })
}

test('the blue vault and the paired counters keep their silhouettes at every LOD',()=>{
  const {world}=packedWorld
  for(const i of [0,6,17]){
    const b=rows[i].building,roof=roofTop(world,b)
    assert.equal(roofDeck(b,roof),undefined)
    const peaks=[]
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],world.height,lod)
      let peak=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let j=0;j<p.count;j++)peak=Math.max(peak,p.getY(j))
        o.geometry.dispose()
      })
      assert.ok(peak>roof.base+(i===0?4.3:2.8)&&peak<=roof.top)
      peaks.push(peak)
    }
    assert.ok(Math.max(...peaks)-Math.min(...peaks)<.05)
  }
})
