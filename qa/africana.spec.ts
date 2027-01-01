import assert from 'node:assert/strict'
import test from 'node:test'
import {atlasPois} from '../src/atlasPois.ts'
import {doorAhead} from '../src/doorways.ts'
import {inside} from '../src/planar.ts'
import {interiors} from '../src/retail.ts'
import {nearStem} from '../src/stemClearance.ts'
import {shopDoor,shopfronts} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {surveyWorld} from './surveyWorld.ts'

const id=60908515,name='AFRICANA'
// 17 August 2016, 1283378227_749665494_23_1471444592.
// The entrance is 32 px to the left of -40.50° on the 500 px panorama.
const camera=[2471.45,1700.43],bearing=-48.2

for(const [format,{world:w}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  test('the café at Haharina 10 faces the street with a path to the right-hand door in '+format,()=>{
    const b=w.city.buildings.find(b=>b.id===id)!
    assert.equal(b.levels,5)
    const fronts=shopfronts.get(b)!
    assert.equal([...fronts.values()].flat().length,1)
    const [shop]=fronts.get(b.p[3])!
    assert.equal(shop.name,name)
    const [pin]=atlasPois(w).filter(p=>p.id==='photo/'+id+'/'+name)
    assert.equal(pin.label,name)
    const [x,z]=b.p[3],[X,Z]=b.p[2],length=Math.hypot(X-x,Z-z)
    const u=(X-x)/length,v=(Z-z)/length,door=shopDoor(shop)
    const dx=x+u*door,dz=z+v*door
    assert.ok(Math.abs(Math.atan2(dx-camera[0],camera[1]-dz)*180/Math.PI-bearing)<.5)
    assert.ok(Math.abs(Math.hypot(dx-pin.p[0],dz-pin.p[1])-2.8)<.02)
    const path=w.city.areas.find(a=>a.id===-260612)!
    for(let d=.5;d<=14.75;d+=.25){
      const a=dx-v*d,c=dz+u*d
      assert.ok(!w.wall(a,c,.36,undefined,true))
      assert.ok(!nearStem(w,a,c,.6))
      if(d>3.25)assert.ok(inside(a,c,path.p))
    }
  })
}

test('the door, four windows, two tapered jambs and eight letters remain on the same bay at all distances',()=>{
  const {world:w}=packedWorld
  const b=w.city.buildings.find(b=>b.id===id)!
  const [x,z]=b.p[3],[X,Z]=b.p[2],length=Math.hypot(X-x,Z-z)
  const u=(X-x)/length,v=(Z-z)/length
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],w.height,lod,w.doors,undefined,(x,z,r)=>w.wall(x,z,r))
    const windows:number[]=[],letters:number[]=[],jambs:number[]=[]
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position'),uv=o.geometry.getAttribute('uv')
      const along=(i:number)=>(p.getX(i)-x)*u+(p.getZ(i)-z)*v
      const depth=(i:number)=>(p.getZ(i)-z)*u-(p.getX(i)-x)*v
      for(let i=0;uv&&i+3<p.count;i+=4){
        const t=(along(i)+along(i+2))/2
        if(t<39||t>52)continue
        if(Math.abs(depth(i)-.268)<.001&&uv.getX(i)>=2){
          assert.equal(interiors[Math.floor(uv.getY(i))],'cafe')
          windows.push(t)
        }
        if(Math.abs(depth(i)-.44)<.001&&Math.abs(uv.getX(i+1)-uv.getX(i)-.0605)<.0001)letters.push(t)
        if(Math.abs(depth(i)-.342)<.001&&Math.abs(depth(i+2)-.342)<.001&&Math.abs(along(i+2)-along(i))>.25){
          const cross=(along(i+1)-along(i))*(p.getY(i+2)-p.getY(i))-(along(i+2)-along(i))*(p.getY(i+1)-p.getY(i))
          assert.ok(cross>0,'both jambs face the pavement')
          jambs.push(t)
        }
      }
      o.geometry.dispose()
    })
    assert.equal(jambs.length,2)
    assert.equal(letters.length,8)
    const door=letters.reduce((a,c)=>a+c,0)/letters.length
    assert.ok(Math.abs(door-48.25)<.01)
    assert.equal(windows.filter(t=>t<door).length,3)
    assert.equal(windows.filter(t=>t>door).length,1)
    if(lod)continue
    const doors=mesh.userData.doors
    const visitor={x:x+door*u-v,y:w.height(x+door*u,z+door*v),z:z+door*v+u,yaw:Math.atan2(v,u)}
    assert.equal(doorAhead([doors],visitor)?.name,name)
    assert.equal(doors.filter(d=>d.kind==='shop').length,1)
    assert.equal(doors.filter(d=>d.kind==='stair').length,3)
  }
})
