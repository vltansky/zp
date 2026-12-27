import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roundArterials} from '../src/roadBends.ts'
import type {City,Point,Road} from '../src/types.ts'

const road=(id:number,p:Point[],extra:Partial<Road>={}):Road=>({id,p,w:11,type:'primary',...extra})
const sites={items:[]}
const bend:Point[]=[[-40,0],[0,0],[30,15]]

test('a rounded arterial stays tangent at both ends and inside the original corridor',()=>{
  const roads=[road(1,bend)]
  roundArterials(roads,sites)
  const p=roads[0].p
  assert.ok(p.length>3)
  assert.equal(p[0],bend[0])
  assert.equal(p.at(-1),bend.at(-1))
  assert.equal(p[1][1],0)
  assert.equal(p.at(-2)![1]*2,p.at(-2)![0])
  let heading=0
  for(let i=1;i<p.length;i++){
    const [x,z]=p[i]
    const angle=Math.atan2(z-p[i-1][1],x-p[i-1][0])
    assert.ok(angle>=heading-1e-8&&angle-heading<8*Math.PI/180)
    heading=angle
    assert.ok(Math.min(Math.abs(z),Math.abs(2*z-x)/Math.sqrt(5))<=.701)
  }
})

test('shared nodes, crossings, sharp turns, bridges and yards keep their exact vertices',()=>{
  const roads=[road(1,bend),road(2,[[0,0],[0,-20]],{type:'service'})]
  roundArterials(roads,sites)
  assert.equal(roads[0].p,bend)
  for(const extra of [{type:'service'},{type:'residential'},{bridge:true},{surface:'gravel'}]){
    const list=[road(1,bend,extra)]
    roundArterials(list,sites)
    assert.equal(list[0].p,bend)
  }
  for(const type of ['crossing','bus_stop']){
    const list=[road(1,bend)]
    roundArterials(list,{items:[{type,p:[2,1]}]})
    assert.equal(list[0].p,bend)
  }
  const square:Point[]=[[-20,0],[0,0],[0,20]]
  const list=[road(1,square)]
  roundArterials(list,sites)
  assert.equal(list[0].p,square)
})

test('the city keeps every shared vertex and both ends of every road',()=>{
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  city.signals=JSON.parse(readFileSync('data/signals.json','utf8'))
  const roads=city.roads.slice(),seen=new Set<string>(),shared=new Set<string>()
  for(const r of roads)for(const p of r.p){
    const key=p.join(',')
    if(seen.has(key))shared.add(key)
    seen.add(key)
  }
  roundArterials(roads,city)
  let changed=0
  for(const [i,r] of roads.entries()){
    const old=city.roads[i]
    if(r===old)continue
    changed++
    assert.equal(r.p[0],old.p[0])
    assert.equal(r.p.at(-1),old.p.at(-1))
    for(const p of old.p)if(shared.has(p.join(',')))assert.ok(r.p.includes(p),String(r.id))
  }
  assert.ok(changed>100)
})
