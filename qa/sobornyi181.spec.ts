import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import type {City,Point} from '../src/types.ts'
import {posts,rails} from '../src/places/entrances/sobornyi181.ts'

const {World,buildBuildings}=await importSource(`
  export {World} from './src/geography.ts'
  export {buildBuildings} from './src/buildings.ts'
`)
const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const corner=city.buildings.find(b=>b.id===163557401)!
const [,[x,z],[a,b]]=corner.p
const w=Math.hypot(x-a,z-b),u=(x-a)/w,v=(z-b)/w
const point=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]

test('181 terrace rails and uprights are solid with a continuous path from the avenue',()=>{
  for(const [s,d,width,depth] of [...rails,...posts]){
    for(const t of [-.48,0,.48])assert.ok(world.wall(...point(s+t*width,d+t*depth),.24))
  }
  for(let d=1;d>=-13;d-=.25){
    for(const s of [4.7,5.4,6.1,11])assert.ok(!world.wall(...point(s,d),.24))
  }
  for(let s=0;s<=12;s+=.25)assert.ok(!world.wall(...point(s,1),.24))
})

test('181 terrace keeps the high central barrel, low wings, rails and open gate at all distances',()=>{
  for(const lod of [0,1,2]){
    const model=buildBuildings([corner],()=>0,lod)
    let crown=false,left=false,right=false,rail=false
    model.traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3){
        const dx=p[i]-x,dz=p[i+2]-z,h=p[i+1],s=u*dx+v*dz,d=u*dz-v*dx
        if(d>-4||d< -12||s<.5||s>10.5)continue
        if(s>4.6&&s<6.2){
          assert.ok(h>2)
          if(h>4.7)crown=true
        }
        if(h>2.3&&h<2.6){
          if(s<1)left=true
          if(s>9.8)right=true
        }
        if(h>.95&&h<1.1&&d>-5)rail=true
      }
    })
    assert.deepEqual([crown,left,right,rail],[true,true,true,true],`LOD ${lod}`)
  }
})

test('218 keeps one low pavilion with solid glazed walls on both avenues',()=>{
  const pavilion=city.buildings.find(b=>b.id===1464310031)!
  for(const edge of [0,4,5]){
    const [x,z]=pavilion.p[edge],[a,b]=pavilion.p[(edge+1)%pavilion.p.length]
    const length=Math.hypot(a-x,b-z)
    for(const t of [.25,.5,.75]){
      const px=x+(a-x)*t,pz=z+(b-z)*t
      assert.ok(world.wall(px,pz,.24))
      assert.ok(!world.wall(px+(b-z)/length,pz-(a-x)/length,.24))
    }
  }
  for(const lod of [0,1,2]){
    const model=buildBuildings([pavilion],()=>0,lod)
    let high=-Infinity,avenue=false,side=false
    model.traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3){
        high=Math.max(high,p[i+1])
        if(Math.abs(p[i+1]-3.38)>.001)continue
        if(p[i+2]>-882)avenue=true
        if(p[i+2]<-901)side=true
      }
    })
    assert.ok(high>4&&high<4.6)
    assert.ok(avenue&&side)
  }
})
