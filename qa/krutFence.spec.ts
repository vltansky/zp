import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {frontages} from '../src/enclosure-data.ts'
import {nearest,distance} from '../src/geography.ts'
import {polyakWalk} from '../src/polyakWalk.ts'
import type {City,Point} from '../src/types.ts'

const fences=frontages.filter(r=>r.way===1451573416||r.way===1451573417)
const segments=fences.flatMap(({p})=>p.slice(1).map((v,i)=>[p[i],v]))
const gap=(p:Point)=>Math.min(...segments.map(([a,b])=>distance(p,nearest(...p,a,b))))

test('the complete metal enclosure of 3-A follows the surveyed northern return and both open gates',()=>{
  const corners:Point[]=[[58.16,-283.44],[63.58,-290.94],[117.72,-247.73],[71.61,-190.24],[20.09,-231.53],[23.4,-237.1]]
  for(const [i,b] of corners.slice(1).entries()){
    const a=corners[i]
    for(let k=0;k<=20;k++){
      const p:Point=[a[0]+k*(b[0]-a[0])/20,a[1]+k*(b[1]-a[1])/20]
      assert.ok(gap(p)<.02,'missing rail at '+p)
    }
  }
  // Surveyed gate nodes are centres, not solid posts.
  for(const p of [[55.12,-279.38],[26.62,-241.39]] as Point[]){
    const posts=segments.flat().filter(q=>distance(p,q)<3.08)
    assert.equal(posts.length,2)
    assert.ok(gap(p)>2.9)
  }
})

test('both access lanes, the wheelchair approach and the walk to the stop stay open',()=>{
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const ways=city.roads.filter(r=>[1451573418,1451573421,529064373].includes(r.id))
  assert.equal(ways.length,3)
  for(const {p} of [...ways,{p:polyakWalk}]){
    for(const [i,b] of p.slice(1).entries()){
      const a=p[i],n=Math.ceil(distance(a,b)*3)
      for(let k=0;k<=n;k++){
        const q:Point=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]
        assert.ok(gap(q)>1.7,'tight lane at '+q)
      }
    }
  }
})

test('abutting mapped runs share one solid post at their joints on both meshes',async()=>{
  const {World}=await import('../src/geography.ts')
  const {enclosures}=await import('../src/enclosures.ts')
  const {InstancedMesh,Matrix4}=await import('three')
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const starts=new Set(frontages.map(r=>r.p[0].join(',')))
  const joints=frontages.map(r=>r.p.at(-1)!).filter(p=>starts.has(p.join(',')))
  assert.ok(joints.length>=3)
  const m=new Matrix4()
  for(const lod of [0,1])for(const [x,z] of joints){
    const fence=enclosures(w,w.near(x,z),lod,[])
    let n=0
    for(const mesh of fence.children){
      if(!(mesh instanceof InstancedMesh))continue
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m)
        const a=m.elements
        if(a[5]>1&&Math.hypot(a[12]-x,a[14]-z)<.01)n++
      }
    }
    assert.equal(n,1,`lod ${lod} joint at ${x},${z} carries ${n} posts`)
  }
})
