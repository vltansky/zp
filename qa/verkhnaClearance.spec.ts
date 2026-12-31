import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,isDrive,nearest} from '../src/geography.ts'
import {surveyWorld} from './surveyWorld.ts'

const {world}=surveyWorld

test('both lane centres of every two-lane one-way road clear walls at car width',()=>{
  let tested=0
  for(const r of world.city.roads){
    if(!isDrive(r)||r.bridge||!r.oneway||r.lanes!==2)continue
    tested++
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i],len=distance(a,b)
      if(len<.01)continue
      const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
      for(let s=0;s<len;s+=.25)for(const d of [-r.w/4,r.w/4]){
        const x=a[0]+s*dx-d*dz,z=a[1]+s*dz+d*dx
        if(world.wall(x,z,.93))assert.fail('road '+r.id+' blocked at '+[x,z])
      }
    }
  }
  assert.ok(tested>=76)
})

test('Verkhna retains its junctions and a continuous pavement beside Sobornyi 175',()=>{
  const road=(id:number)=>world.city.roads.find(r=>r.id===id)!
  const r=road(113812711)
  assert.ok(r.oneway&&r.lanes===2&&r.w===6.7)
  assert.deepEqual(r.p[0],road(113812709).p.at(-1))
  assert.deepEqual(r.p.at(-1),road(1161158580).p.at(-1))
  assert.ok(r.p.some(p=>distance(p,road(113812715).p.at(-1)!)<.01))
  const [a,b]=world.city.buildings.find(o=>o.id===163559970)!.p.slice(9,11)
  const len=distance(a,b)
  assert.ok(len>65)
  for(let t=0;t<=1;t+=.002){
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
    const gap=Math.min(...r.p.slice(1).map((p,i)=>distance([x,z],nearest(x,z,r.p[i],p))))-r.w/2
    assert.ok(gap>=1.625,'pavement at '+[x,z]+' only '+gap+' m wide')
  }
})
