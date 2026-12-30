import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import type {BufferGeometry,MeshStandardMaterial} from 'three'
import type {Site} from '../src/landmarks.ts'
import type {World} from '../src/geography.ts'
import {metalurhivSquare} from '../src/places/scenery/metalurhivSquare.ts'

test('Metalurhiv has continuous textured castings on all four steel faces',()=>{
  const relief=new Set<number>()
  let steel=false
  const site={
    bar(){},
    put(_x:number,y:number,_z:number,_w:number,_h:number,_d:number,_color:number,g?:BufferGeometry,m?:MeshStandardMaterial,yaw=0){
      if(!g||!m?.map)return
      if(y>4&&m.metalness>.4)steel=true
      if(!m.bumpMap||!g.index)return
      const p=g.getAttribute('position')
      if(p.count<300)return
      assert.ok(p.array.every(Number.isFinite))
      assert.equal(g.getAttribute('uv').count,p.count)
      const normals=g.getAttribute('normal')
      assert.ok(normals.array.every(Number.isFinite))
      // The plate centres are the first vertices of each disconnected fan.
      const centres=new Set<number>()
      for(let i=0;i<g.index.count;i+=3){
        const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2)
        if(p.getY(a)>2.94&&b===a+1&&c===a+2)centres.add(a)
      }
      assert.equal(centres.size,4)
      for(const index of centres)assert.ok(normals.getZ(index)>.9)
      relief.add(yaw)
    }
  }
  metalurhivSquare(site as unknown as Site,{ground:()=>0} as World)
  assert.equal(relief.size,4)
  assert.ok(steel)
})
