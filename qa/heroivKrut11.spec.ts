import assert from 'node:assert/strict'
import test from 'node:test'
import {world,buildBuildings} from './passageGeometry.mjs'
import {quarterColors} from '../src/profiles.ts'
import type {Building} from '../src/types.ts'

test('only the reported corner of the nine related blocks has the Krut shopfront',()=>{
  const blocks=world.city.buildings.filter((b:Building)=>quarterColors.has(b.id))
  assert.equal(blocks.length,quarterColors.size)
  for(const lod of [0,1,2]){
    const hosts=[]
    for(const b of blocks){
      const group=buildBuildings([b],world.height,lod,world.doors)
      const [x,z]=b.p[0],[a,c]=b.p[1],len=Math.hypot(a-x,c-z)
      const u=(a-x)/len,v=(c-z)/len
      let sign=0,glass=0
      for(const mesh of group.children){
        if(!mesh.isMesh)continue
        const p=mesh.geometry.attributes.position
        for(let i=0;i<p.count;i++){
          const dx=p.getX(i)-x,dz=p.getZ(i)-z
          const along=dx*u+dz*v,out=dx*v-dz*u
          if(along<7.4||along>11.6)continue
          if(mesh.material.name==='sign'&&Math.abs(out-.743)<.001)sign++
          if(mesh.material.name==='glass'&&Math.abs(out-.235)<.001)glass++
        }
      }
      if(sign){
        hosts.push(b.id)
        assert.equal(sign,28)
        assert.equal(glass,8)
        for(const along of [8,9,10,11]){
          const px=x+along*u,pz=z+along*v
          assert.ok(world.wall(px+.1*v,pz-.1*u,.24))
          assert.ok(!world.wall(px+.85*v,pz-.85*u,.24))
        }
      }
    }
    assert.deepEqual(hosts,[164433977])
  }
})
