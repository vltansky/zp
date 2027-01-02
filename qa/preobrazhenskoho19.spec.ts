import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {inArea} from '../src/geography.ts'
import {withPreobrazhenskoho19} from '../src/places/scenery/preobrazhenskoho19.ts'

test('Preobrazhenskoho 19 has its six doors, play strip and open yard lane',()=>{
  const {world:w}=packedWorld,{city}=w
  assert.equal(withPreobrazhenskoho19(city),city,'applied once')
  const lots=city.areas.filter(a=>a.parking?.id===-102808893)
  assert.equal(lots.length,1)
  assert.equal(lots[0].parking!.cars.length,4)
  for(const [x,z] of lots[0].parking!.cars){
    assert.ok(inArea(x,z,lots[0]))
    assert.ok(w.near(x,z).parked.some(p=>p.x===x&&p.z===z),[x,z].join(','))
  }
  const own=city.details!.filter(d=>d.id?.startsWith('preobrazhenskoho/'))
  assert.equal(own.filter(d=>d.kind==='playground').length,1)
  assert.equal(own.filter(d=>d.kind==='shelter_roof').length,6)
  // Three shelters were mapped as plain buildings and may not stand twice.
  assert.ok(!city.buildings.some(b=>[200241877,200241905,200241914].includes(b.id)))
  for(const r of city.roads.filter(r=>[397935151,397935155,-397935155].includes(r.id)))for(let i=1;i<r.p.length;i++){
    const [a,b]=[r.p[i-1],r.p[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]))
    for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;assert.ok(!w.wall(x,z,.9),[r.id,x,z].map(Math.round).join(','))}
  }
  // Nothing of ours stands inside a building.
  for(const d of own.filter(d=>d.kind!=='playground'))for(const [x,z] of d.p)
    assert.ok(!city.buildings.some(b=>inArea(x,z,b as never)),d.id+' '+[x,z])
})
