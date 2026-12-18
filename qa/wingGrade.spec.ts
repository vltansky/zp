import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fitWings,tenantSeed} from '../src/wingGrade.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {Building,Point} from '../src/types.ts'
import type {Frontage} from '../src/storefronts.ts'

const p:Point[]=[[0,0],[0,54],[13,54],[13,13],[82,13],[82,0]]
const slope=(x:number,z:number)=>50+(x+z)*.092
const b:Building={id:1,p,type:'apartments'}
const area=(r:Point[])=>r.reduce((sum,[x,z],i)=>sum+x*r[(i+1)%r.length][1]-z*r[(i+1)%r.length][0],0)/2

test('subdivide both arms on grade, keep every original corner and seal both sides of every joint',()=>{
  const shells=fitWings(p,slope,[[43,0],[0,27]])
  assert.ok(shells&&shells.length>=3)
  assert.ok(Math.abs(shells.reduce((sum,s)=>sum+area(s.ring),0)-area(p))<1e-6)
  const corners=shells.flatMap(s=>s.ring)
  assert.ok(p.every(c=>corners.filter(v=>v===c).length===1))
  for(const s of shells){
    for(const [a,h] of s.joints){
      const end=s.ring[(s.ring.indexOf(a)+1)%s.ring.length]
      assert.ok(shells.some(v=>v.joints.get(end)===s.level&&v.level===h))
      for(const [x,z] of [[43,0],[0,27]])assert.ok(Math.hypot(a[0]-x,a[1]-z)>3)
    }
  }
})

test('keep shop centres in world coordinates exactly once even if the second shop lies on a new section',()=>{
  const front:Frontage[]=[7,70].map(center=>({center,width:6,name:'Store '+center,source:b}))
  const parts=fitWings(p,slope,[],new Map([[p[5],front]]))
  assert.ok(parts)
  const world=parts.flatMap(s=>s.ring.flatMap(a=>(s.shops?.get(a)??[]).map(v=>a[0]-v.center)))
  assert.deepEqual(world.map(Math.round).sort((a,b)=>a-b),[12,75])
  assert.deepEqual(front.map(s=>s.center),[7,70])
  const shops=new Map([[p[5],front]])
  assert.equal(tenantSeed(p,1,shops,{...front[1],center:2}),2+5*643)
  assert.equal(fitWings(p,()=>64,[]),undefined)
})

test('replace the missing Central 25 floor count only for the known outline and respect measured levels',()=>{
  const buildings:Building[]=JSON.parse(readFileSync('data/city.json','utf8')).buildings
  const tower=buildings.find(b=>b.id===117092395)!
  assert.equal(buildingStyle(tower).levels,12)
  assert.equal(buildingStyle({...tower,levels:14}).levels,14)
  assert.equal(buildingStyle({...tower,number:'23'}).levels,5)
  assert.equal(buildingStyle({...tower,p}).levels,5)
})
