import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildBuildings,player,world} from './passageGeometry.mjs'
import {clockwise} from '../src/storefronts.ts'
import type {Building} from '../src/types.ts'

test('mapped doors on short apartment walls face a clear approach at all three distances',()=>{
  const seen:number[]=[]
  for(const b of world.city.buildings as Building[]){
    if(!b.entrances?.length||!['apartments','residential'].includes(b.type))continue
    const ring=clockwise(b.p)
    for(const [x,z] of b.entrances){
      const i=ring.findIndex(([a,c],i)=>{
        const [h,k]=ring[(i+1)%ring.length],len=Math.hypot(h-a,k-c)
        const along=((x-a)*(h-a)+(z-c)*(k-c))/len
        return len<3.1&&along>=0&&along<len-.001&&Math.abs((x-a)*(k-c)-(z-c)*(h-a))<.01*len
      })
      if(i<0)continue
      seen.push(b.id)
      const [a,c]=ring[i],[h,k]=ring[(i+1)%ring.length],len=Math.hypot(h-a,k-c)
      const u=(h-a)/len,v=(k-c)/len
      for(let step=4;step<=36;step++)assert.ok(player.free(x-v*step/10,z+u*step/10,false),String(b.id))
      for(const lod of [0,1,2] as const){
        const group=buildBuildings([b],world.height,lod,world.doors)
        let count=0
        for(const mesh of group.children){
          if(!mesh.isMesh||mesh.material.name!=='glass')continue
          const p=mesh.geometry.attributes.position.array
          for(let j=0;j+11<p.length;j+=12){
            const dx=p[j+3]-p[j],dz=p[j+5]-p[j+2]
            if(Math.abs(Math.hypot(dx,dz)-1.6)>.003||Math.abs(p[j+7]-p[j+1]-2.23)>.003)continue
            const cx=p[j]+dx/2,cz=p[j+2]+dz/2
            if(Math.hypot(cx-x,cz-z)>.28)continue
            assert.ok(Math.hypot(cx-x+.19*v,cz-z-.19*u)<.01,`wrong side at ${b.id}`)
            assert.ok(Math.abs(p[j+1]-world.height(x,z)-.14)<.01,`sill at ${b.id}`)
            count++
          }
        }
        assert.equal(count,1,`${b.id}, LOD ${lod}`)
      }
    }
  }
  assert.deepEqual(seen.sort(),[1195063945,1493964491])
})
