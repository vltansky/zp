import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'

const {world:w}=packedWorld
const north=[25482515,970897781,916267611,163080377],south=[970897779,213848575,162975656,57016218]
const edges=(ids:number[])=>w.city.roads.filter(r=>ids.includes(r.id)).flatMap(r=>r.p.slice(1).map((b,i)=>({r,a:r.p[i],b})))

// 2016 panoramas and the 2012 satellite show one even strip here (#388, #389).
test('the grass in the middle of Sobornyi keeps one width from Zaporizka square to the park',()=>{
  const other=edges(north),gaps:number[]=[]
  for(const {r,a,b} of edges(south))for(let s=0;s<distance(a,b);s+=5){
    const t=s/distance(a,b),x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1])
    const [d,near]=other.map(e=>[distance([x,z],nearest(x,z,e.a,e.b)),e.r.w] as const).sort((p,q)=>p[0]-q[0])[0]
    gaps.push(d-r.w/2-near/2)
  }
  gaps.sort((p,q)=>p-q)
  assert.ok(gaps.length>200,`${gaps.length} samples`)
  const at=(k:number)=>gaps[Math.floor(k*(gaps.length-1))]
  assert.ok(at(.05)>2.2&&at(.95)<3,`${at(.05).toFixed(2)} to ${at(.95).toFixed(2)} m`)
  assert.ok(at(0)>1.2&&at(1)<5,`${at(0).toFixed(2)} to ${at(1).toFixed(2)} m`)
})
