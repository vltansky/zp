import assert from 'node:assert/strict'
import test from 'node:test'
import {distance,inArea,nearest} from '../src/geography.ts'
import {frame} from '../src/mapDetail.ts'
import {nearStem} from '../src/stemClearance.ts'
import {withCharivnaStop} from '../src/places/scenery/charivnaStop.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const {world:w}=packedWorld
const {city}=w
const details=[...w.cells.values()].flatMap(c=>c.details)
const stop=details.find(d=>d.id==='charivna/54')!

function gapTo(p:Point,line:Point[]){
  return Math.min(...line.slice(1).map((q,i)=>distance(p,nearest(...p,line[i],q))))
}

test('54th Shop shelter faces Charivna without duplicating the mapped service stop',()=>{
  assert.equal(withCharivnaStop(city),city)
  assert.equal(stop.kind,'shelter')
  assert.equal(details.filter(d=>d.id==='stop/4195914596').length,1)
  assert.equal(details.filter(d=>d.kind==='bus_stop'&&distance(d.p[0],stop.p[0])<40).length,0)
  const at=frame(stop)
  const road=city.roads.find(r=>r.id===98730500)!
  const fromRoad=(u:number,v:number)=>{
    const p=at(u,v)
    return gapTo(p,road.p)
  }
  assert.ok(fromRoad(0,2)<fromRoad(0,0))
  const booth=details.find(d=>d.id==='charivna/54/kiosk')!
  assert.equal(booth.kind,'kiosk')
  assert.ok(w.wall(...booth.p[0],.35))
  for(let u=-10;u<10;u+=.25){
    assert.ok(!w.wall(...at(u,2),.4),String(u))
    assert.ok(!w.wall(...at(u,9),1.3),String(u))
  }
})

test('both ways off the waiting pad connect to the walk beside No. 159',()=>{
  const pad=city.areas.find(a=>a.id===-41959145961)!
  assert.ok(inArea(...stop.p[0],pad))
  const path=city.roads.find(r=>r.id===158438469)!
  for(const id of [-41959145962,-41959145963]){
    const strip=city.areas.find(a=>a.id===id)!
    const [[x,z],[u,v],,[a,b]]=strip.p
    let gap=Infinity
    for(let i=0;i<=150;i++){
      const px=(x+u)/2+(a-x)*i/150,pz=(z+v)/2+(b-z)*i/150
      gap=Math.min(gap,gapTo([px,pz],path.p))
      assert.ok(!w.wall(px,pz,.4)&&!nearStem(w,px,pz,.6),String([px,pz]))
    }
    assert.ok(gap<.3)
  }
})
