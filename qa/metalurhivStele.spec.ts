import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import type {BufferGeometry,MeshStandardMaterial} from 'three'
import type {Site} from '../src/landmarks.ts'
import type {World} from '../src/geography.ts'
import {metalurhivSquare} from '../src/places/scenery/metalurhivSquare.ts'

test('Metalurhiv has continuous textured castings on all four steel faces',()=>{
  const relief=new Map<number,BufferGeometry>()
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
        const z=.63-(p.getY(a)-1.73)*.617/6.26
        if(Math.abs(p.getZ(a)-z-.031)<.001&&b===a+1&&c===a+2)centres.add(a)
      }
      const side=Math.round(yaw/(Math.PI/2))
      assert.equal(centres.size,[4,5,5,5][side])
      for(const index of centres)assert.ok(normals.getZ(index)>.9)
      // The low right sample is detached on the rear, the low left is a flat plate on the east.
      const low=(x:number,y:number)=>Array.from({length:p.count},(_,i)=>i).some(i=>
        Math.hypot(p.getX(i)-x,p.getY(i)-y)<.055&&p.getZ(i)>.63-(y-1.73)*.099+.05)
      if(side===1)assert.ok(!low(-.34,1.92)&&low(.34,1.92))
      if(side===2)assert.ok(low(.49,1.99)&&!low(.34,1.99))
      if(side===3)assert.ok(low(-.34,1.94)&&low(.34,1.94))
      relief.set(yaw,g)
    }
  }
  metalurhivSquare(site as unknown as Site,{ground:()=>0} as World)
  assert.equal(relief.size,4)
  assert.equal(new Set(relief.values()).size,4)
  assert.ok(steel)
})
