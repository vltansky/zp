import assert from 'node:assert/strict'
import test from 'node:test'
import {doorAhead} from '../src/doorways.ts'
import {bank111a,columns,withSobornyi111a} from '../src/places/scenery/sobornyi111a.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {shopDoor,visibleFronts} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {world,buildBuildings} from './passageGeometry.mjs'

test('Sobornyi 111-А has five office floors and keeps the bank entrance between the columns',()=>{
  for(const {world:w,city} of [surveyWorld,packedWorld]){
    const b=w.city.buildings.find(b=>b.id===bank111a)!
    assert.equal(withSobornyi111a(w.city),w.city)
    assert.deepEqual(b.p,city.buildings.find(a=>a.id===b.id)!.p)
    const roof=roofTop(w,b)
    assert.equal(roof.style.levels,5)
    assert.equal(roofDeck(b,roof),undefined,'the circular cap rises above the eaves')
    const faces=visibleFronts(b)!
    assert.equal(faces.size,1)
    const [bank,...rest]=faces.get(b.p[2])!
    assert.equal(rest.length,0)
    assert.equal(bank.name,'Банк')
    const [x,z]=b.p[2],[a,c]=b.p[1],length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
    const blocked=(s:number,d:number)=>w.wall(x+s*u-d*v,z+s*v+d*u,.32)
    for(const [offset,d] of columns)assert.ok(blocked(length/2+offset,d))
    for(let d=.57;d<20;d+=.2)assert.ok(!blocked(shopDoor(bank),d))
    for(let s=-1;s<length+1;s+=.2)assert.ok(!blocked(s,4))
  }
})

test('the three glazing rows bow towards the avenue and keep the sign and one working door',()=>{
  const b=world.city.buildings.find(b=>b.id===bank111a)!
  const [x,z]=b.p[2],[a,c]=b.p[1],length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
  const roof=roofTop(world,b)
  for(const lod of [0,1,2]){
    const mesh=buildBuildings([b],world.height,lod,world.doors)
    const rows=new Set<number>()
    let peak=-Infinity,wing=0,centre=0,sign=0
    for(const child of mesh.children){
      if(!child.isMesh)continue
      const p=child.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),dx=p.getX(i)-x,dz=p.getZ(i)-z
        const off=Math.abs(dx*u+dz*v-length/2),depth=-dx*v+dz*u
        peak=Math.max(peak,y)
        if(child.material.name==='sign'&&off<2&&depth>0)sign++
        if(child.material.name!=='glass'||depth<1||y<roof.eaves-11.6)continue
        if(off>10)wing=Math.max(wing,depth)
        if(off<1){
          centre=Math.max(centre,depth)
          rows.add(Math.floor((roof.eaves-y)/3.85))
        }
      }
      child.geometry.dispose()
    }
    assert.deepEqual([...rows].sort(),[0,1,2])
    assert.ok(wing>1.6&&centre>wing+2&&centre<4.7)
    assert.ok(peak<=roof.top&&peak>roof.eaves)
    assert.ok(sign>0)
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const [door]=doors
    assert.equal(door.name,'Банк')
    assert.equal(doorAhead([doors],{x:door.x-v,y:door.y,z:door.z+u,yaw:Math.atan2(v,u)}),door)
  }
})
