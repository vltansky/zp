import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {World,distance} from '../src/geography.ts'
import {panoramaPins,panoramaShops} from '../src/panoramaShops.ts'
import {shopfronts} from '../src/storefronts.ts'
import {evidence,fronts} from './sobornyiRegister.mjs'
import type {Point} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
const byId=new Map(world.city.buildings.map(b=>[b.id,b]))

test('every sign read on the 2016 panoramas stands within two metres of its measured place',()=>{
  const placed=[...panoramaShops.map(s=>({...s,node:undefined as number|undefined})),
    ...[...panoramaPins].flatMap(([node,[name,,,wall]])=>wall?[{...wall,name,node}]:[])]
  assert.ok(placed.length>50)
  for(const {building,from,to,at,name,node} of placed){
    const b=byId.get(building)!,[ax,az]=b.p[from],[bx,bz]=b.p[to],length=distance(b.p[from],b.p[to])
    const want:Point=[ax+(bx-ax)*at/length,az+(bz-az)*at/length]
    const signs=[...shopfronts.get(b)??[]].flatMap(([a,list])=>{
      const start=b.p.indexOf(a),end=start===from?b.p[to]:start===to?b.p[from]:undefined
      if(!end)return []
      const wall=distance(a,end)
      return list.filter(s=>s.name===name&&(!node||'node' in s.source&&s.source.node===node))
        .map(s=>distance(want,[a[0]+(end[0]-a[0])*s.center/wall,a[1]+(end[1]-a[1])*s.center/wall]))
    })
    assert.equal(signs.length,1,`${building} ${name}`)
    assert.ok(signs[0]<2,`${building} ${name} ${signs[0]}`)
  }
})

test('no sign on Соборний rests only on a point mapped after 2016',()=>{
  const past=JSON.parse(readFileSync('qa/sobornyiTenants2016.json','utf8'))
  assert.deepEqual(fronts().filter(f=>evidence(f,past[f.node])[0]==='нет источника').map(f=>f.name),[])
})
