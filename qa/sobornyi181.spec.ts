import {markCell} from '../src/chains.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import type {Point} from '../src/types.ts'
import {piers,posts,rails} from '../src/places/entrances/sobornyi181.ts'
import {surveyWorld} from './surveyWorld.ts'

const {World,buildBuildings}=await importSource(`
  export {World} from './src/geography.ts'
  export {buildBuildings} from './src/buildings.ts'
`)
const {city,world}=surveyWorld
const corner=city.buildings.find(b=>b.id===163557401)!
const [,[x,z],[a,b]]=corner.p
const w=Math.hypot(x-a,z-b),u=(x-a)/w,v=(z-b)/w
const point=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]

test('181 terrace rails and uprights are solid with a continuous path from the avenue',()=>{
  for(const [s,d,width,depth] of [...rails,...piers,...posts]){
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
    let crown=false,left=false,right=false,rail=false,panel=false,hem=false
    model.traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3){
        const dx=p[i]-x,dz=p[i+2]-z,h=p[i+1],s=u*dx+v*dz,d=u*dz-v*dx
        if(d>-4||d< -12||s<.5||s>10.5)continue
        if(s>4.3&&s<6.5&&h>3.2&&h<4&&d>-4.6)panel=true
        if(s>4.6&&s<6.2){
          assert.ok(h>2)
          if(h>4.7)crown=true
        }
        if(s>10&&Math.abs(h-2.32)<.01)hem=true
        if(h>2.3&&h<2.6){
          if(s<1)left=true
          if(s>9.8)right=true
        }
        if(h>.95&&h<1.1&&d>-5)rail=true
      }
    })
    assert.deepEqual([crown,left,right,rail,panel,hem],[true,true,true,true,true,true],`LOD ${lod}`)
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
    let high=-Infinity,avenue=false,side=false,signVertices=0
    model.traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3){
        high=Math.max(high,p[i+1])
        if(Math.abs(p[i+1]-3.5)<.001){
          const {l,w}=markCell('colins')
          const u=Math.round(m.geometry.attributes.uv.getX(i/3)*1024)-1024
          assert.ok(u===l||u===l+w)
          signVertices++
        }
        if(Math.abs(p[i+1]-3.38)>.001)continue
        if(p[i+2]>-882)avenue=true
        if(p[i+2]<-901)side=true
      }
    })
    assert.ok(high>4&&high<4.6)
    assert.ok(avenue&&side)
    assert.equal(signVertices,lod===2?0:2)
  }
})

test('218 shop steps meet the pavement and carry pedestrians to the double doors',()=>{
  const p=city.buildings.find(b=>b.id===1464310031)!.p
  const [x,z]=p[0],[a,b]=p[5],length=Math.hypot(a-x,b-z)
  const at=(d:number):Point=>[x+.55*(a-x)-d*(b-z)/length,z+.55*(b-z)+d*(a-x)/length]
  const base=world.height(...at(1.82))
  for(const [d,step] of [[1.82,0],[1.33,1],[.97,2],[.48,3]]){
    assert.ok(!world.wall(...at(d),.24))
    assert.ok(Math.abs(world.ground(...at(d))-base-.15*step)<.01)
  }
  assert.ok(world.wall(...at(1.32),.81))
})

test('155 flat shop occupies only the Myru wing and leaves its outer pavement clear',()=>{
  const house=city.buildings.find(b=>b.id===164362728)!
  const [[a,b],[x,z]]=house.p,w=Math.hypot(a-x,b-z),u=(a-x)/w,v=(b-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  for(let s=16;s<=34;s+=.5){
    for(const d of [.5,1.6,3.15])assert.ok(world.wall(...at(s,d),.24))
    assert.ok(!world.wall(...at(s,3.8),.24))
  }
  for(const s of [15,35])assert.ok(!world.wall(...at(s,2),.24))
  for(const lod of [0,1,2]){
    const model=buildBuildings([house],()=>0,lod)
    let roof=0,panes=0
    model.traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3){
        const dx=p[i]-x,dz=p[i+2]-z,s=u*dx+v*dz,d=u*dz-v*dx
        if(s<15.8||s>34.2||d<3)continue
        if(Math.abs(d-3.31)<.01)roof=Math.max(roof,p[i+1])
        if(Math.abs(d-3.125)<.01&&Math.abs(p[i+1]-3.22)<.01)panes++
      }
    })
    assert.ok(Math.abs(roof-3.44)<.01)
    assert.equal(panes,20)
  }
})

test('218 upper storeys reach the Metalurhiv corner above the recessed shop at every LOD',()=>{
  const block=city.buildings.find(b=>b.id===114520204)!
  const [x,z]=city.buildings.find(b=>b.id===1464310031)!.p[0]
  for(const lod of [0,1,2]){
    const levels=new Set<number>()
    buildBuildings([block],()=>0,lod).traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3)if(Math.hypot(p[i]-x,p[i+2]-z)<10&&p[i+1]>=5)
        levels.add(Math.floor(p[i+1]/4))
    })
    for(const floor of [1,2,3,4])assert.ok(levels.has(floor),`floor ${floor}, LOD ${lod}`)
  }
})

test('218 windows share a continuous display across panes on both street fronts',()=>{
  const pavilion=city.buildings.find(b=>b.id===1464310031)!
  for(const lod of [0,1,2]){
    const sides=new Set<string>()
    buildBuildings([pavilion],()=>0,lod).traverse(m=>{
      if(!m.isMesh)return
      const {position,uv}=m.geometry.attributes
      for(let i=0;i<position.count;i++){
        const u=uv.getX(i)
        if(u>256&&u%1>.1&&u%1<.9)sides.add(position.getZ(i)<-890?'side':'front')
      }
    })
    assert.equal(sides.size,2)
  }
})
