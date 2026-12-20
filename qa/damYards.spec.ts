import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {inside} from '../src/geography.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import {paved} from '../src/groundGrid.ts'
import {damYards05Shrubs} from '../src/damYards05Plan.ts'
import {damYards27Bed,damYards27Shrubs} from '../src/damYards27Plan.ts'
import {entrances} from '../src/entrances.ts'
import * as damYards from '../src/damYardsPlan.ts'
import type {Building,Point} from '../src/types.ts'

const {buildings}=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')) as {buildings:Building[]}

test('the two courtyard annexes flank the existing stepped entrance',()=>{
  const [porch]=entrances(buildings.filter(b=>b.id===162960849),()=>50)
  assert.ok(porch,'the drawn entrance needs a physical approach')
  const at=(u:number,d:number):Point=>[porch.x+porch.u*u-porch.v*d,porch.z+porch.v*u+porch.u*d]
  for(const u of [-3,3]){
    assert.ok(porch.blocked(...at(u,.7),.3))
    assert.ok(!porch.blocked(...at(u,2),.3))
  }
  for(const d of [.4,.92,1.26,1.65])assert.ok(!porch.blocked(...at(0,d),.3))
  assert.ok(porch.blocked(...at(0,.4),.9))
  for(const [d,h] of [[.4,50.42],[.92,50.27],[1.26,50.12],[1.65,50]]){
    assert.ok(Math.abs(porch.ground(...at(0,d),50)-h)<.001)
  }
})


test('archived wall fixtures stay in solid piers and clear the entrance and balconies',()=>{
  const wall=buildings.find(b=>b.id===damYards.damYardsWing)!
  const [a,b]=wall.p.slice(damYards.damYardsEntryEdge,damYards.damYardsEntryEdge+2)
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  assert.equal(typeof damYards.damYardsServices,'function')
  const plan=damYards.damYardsServices(length)
  const bays=Math.floor(length/3.44),span=length/bays
  const door=damYards.damYardsStair(length).center*length
  const fixtures=[plan.duct,...plan.drains,...plan.condensers,plan.ladder]
  assert.equal(plan.drains.length,2)
  assert.ok(plan.condensers.length>=3)
  for(const {u,width} of fixtures){
    assert.ok(u-width/2>0&&u+width/2<length)
    assert.ok(Math.abs(u-door)>1.41+width/2,'the portal surround needs a clear reveal')
    for(let i=0;i<bays;i++){
      const opening=i%4===1?1.50:.94
      assert.ok(Math.abs(u-(i+.5)*span)>opening+width/2,'a wall fixture overlaps an opening')
    }
  }
  for(const [i,unit] of plan.condensers.entries()){
    for(const other of plan.condensers.slice(i+1)){
      assert.ok(Math.abs(unit.u-other.u)>.81||Math.abs(unit.height-other.height)>.69)
    }
  }
})

test('the archival oculi belong to the upper centre of the long rear wall of 232',()=>{
  const building=buildings.find(b=>b.id===163552839)!
  const [a,b]=building.p.slice(5,7)
  const width=Math.hypot(b[0]-a[0],b[1]-a[1])
  assert.equal(typeof damYards.damYards232Rear,'function')
  assert.equal(damYards.damYards232Rear(building.id,11,width),undefined)
  assert.equal(damYards.damYards232Rear(162960849,5,width),undefined)
  const rear=damYards.damYards232Rear(building.id,5,width)
  assert.ok(rear)
  assert.equal(rear.oculi.length,2)
  assert.equal(rear.windows.length,2)
  assert.ok(Math.abs(rear.oculi[0]+rear.oculi[1]-width)<.001)
  assert.ok(Math.abs(rear.windows[0]+rear.windows[1]-width)<.001)
  assert.ok(rear.oculi[0]<rear.windows[0]&&rear.oculi[1]>rear.windows[1])
  assert.ok(rear.replaces(rear.oculi[0])&&rear.replaces(rear.windows[1]))
  assert.ok(!rear.replaces(width*.1)&&!rear.replaces(width*.9))
})


test('the rear attic finish terminates above the lower storeys',()=>{
  const rear=damYards.damYards232Rear(163552839,5,71.34)!
  assert.equal(rear.base(20,3.51),20-3.51)
  assert.equal(rear.base(32,3.18),32-3.18)
})


test('the archival school court crosses the page seam and ends before the park verge',()=>{
  const school=buildings.find(b=>b.id===163552842)!
  for(const p of [[-1171,-1293],[-1171,-1280.1],[-1171,-1279.9],[-1172,-1267]] as const){
    assert.ok(!inside(p[0],p[1],school.p))
    assert.ok(paved(...p),'historic open court '+p)
  }
  for(const p of [[-1198,-1288],[-1172,-1320],[-1187,-1247],[-1152,-1259]] as const){
    assert.ok(!paved(...p),'keep the planted margins '+p)
  }
})

test('the 02 SW crowns have one local page owner outside the school court',()=>{
  const owners=new Map<string,number>()
  for(const i of [-10,-9,-8,-7])for(const j of [-12,-11,-10,-9]){
    for(const [x,z] of damYards.damYards02Trees({i,j})){
      assert.equal(Math.floor(x/128),i)
      assert.equal(Math.floor(z/128),j)
      assert.ok(!paved(x,z),'stem clear of the surfaced yard and other authored walks')
      assert.ok(!buildings.some(b=>inside(x,z,b.p)),'stem outside walls')
      const k=x+','+z
      owners.set(k,(owners.get(k)??0)+1)
    }
  }
  assert.deepEqual([...owners.values()],[1,1,1,1,1,1])
})

test('the Lobanovskoho court has two planting islands and a narrow paved strip at the rear wall',()=>{
  const block=buildings.find(b=>b.id===163553733)!
  const layout=damYards.damYardsLobanovskohoCourt
  assert.equal(layout.islands.length,2)
  for(const {center} of layout.islands){
    assert.ok(inside(...center,layout.apron))
    assert.ok(!inside(...center,block.p))
    assert.ok(!paved(...center),'retain the earth inside the planting islands')
  }
  const [a,b]=[block.p[3],block.p[2]]
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,u=(a[1]-b[1])/length,v=(b[0]-a[0])/length
  assert.ok(paved(x+u*.8,z+v*.8))
  assert.ok(!paved(x+u*3.6,z+v*3.6))
  assert.equal(damYards.damYards19Finish(block.id,0),undefined)
  assert.ok(damYards.damYards19Finish(block.id,2))
})

test('both academy courts have the archival surface inside the existing building envelope',()=>{
  const academy=buildings.find(b=>b.id===163553690)!
  for(const pt of [[-546,-1259],[-573,-1238],[-597,-1193]] as const){
    assert.ok(!inside(pt[0],pt[1],academy.p))
    assert.ok(paved(...pt),'light court '+pt)
  }
  for(const pt of [[-604,-1254],[-635,-1181],[-648,-1112],[-528,-1226]] as const){
    assert.ok(!paved(...pt),'the surrounding verges stay planted '+pt)
  }
})

test('the archival Glinka apron is behind the hall and does not fill the residential lawns',()=>{
  const hall=buildings.find(b=>b.id===162825890)!
  for(const pt of [[-744,-1031],[-736,-1024.1],[-736,-1023.9]] as const){
    assert.ok(!inside(pt[0],pt[1],hall.p))
    assert.ok(paved(...pt),'paved apron '+pt)
  }
  for(const pt of [[-801,-982],[-795,-996],[-833,-910]] as const){
    assert.ok(!paved(...pt),'the residential lawn remains open '+pt)
  }
})

test('the 09 northeast rear apron widens the historic lane without paving the inner lawn',()=>{
  for(const point of [[-461,-971],[-455,-965]] as Point[])assert.ok(paved(...point))
  for(const point of [[-451,-976],[-440,-1061],[-429,-996]] as Point[])assert.ok(!paved(...point))
})

test('the courtyard of No. 58 retains its light apron, green verge and unsealed hotel yard',()=>{
  for(const point of [[767.9,-149],[768.1,-149],[779,-141],[784,-128.1],[784,-127.9]] as Point[])assert.ok(paved(...point))
  for(const point of [[781,-153],[742,-114],[720,-57]] as Point[])assert.ok(!paved(...point))
})


test('the low courtyard block keeps its raised terracotta roof at each building detail level',()=>{
  const block=buildings.find(b=>b.id===312042967)!
  const {rise,levels,small}=buildingStyle(block)
  const eaves=50+rise*levels+(small?.14:.66)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([block],()=>50,lod)
    const roof=group.children.some(mesh=>{
      if(!mesh.isMesh||mesh.material.name!=='plain')return false
      const {position,color}=mesh.geometry.attributes
      for(let i=0;i<position.count;i++){
        if(position.getY(i)>eaves+.8&&color.getX(i)>.18&&color.getX(i)>2*color.getY(i))return true
      }
      return false
    })
    assert.ok(roof,`the terracotta ridge must survive LOD ${lod}`)
  }
})

test('the Tilizhenka surfaces reach the residential approaches and stop before the court of No. 175',()=>{
  for(const point of [[-468,-715],[-429,-698],[-395,-682]] as Point[])assert.ok(paved(...point))
  for(const point of [[-475,-727],[-416,-690],[-322,-704]] as Point[])assert.ok(!paved(...point))
})

test('the red courtyard roof near Sobornyi 177 keeps its colour without adding a ridge',()=>{
  const block=buildings.find(b=>b.id===163559953)!
  const {rise,levels,small}=buildingStyle(block)
  const eaves=50+rise*levels+(small?.14:.66)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([block],()=>50,lod)
    assert.ok(group.children.some(mesh=>{
      if(!mesh.isMesh||mesh.material.name!=='plain')return false
      const {position,color}=mesh.geometry.attributes
      for(let i=0;i<position.count;i++){
        if(Math.abs(position.getY(i)-eaves)<.02&&color.getX(i)>.18&&color.getX(i)>2*color.getY(i))return true
      }
      return false
    }),`the red roof must be visible at LOD ${lod}`)
  }
})

test('the 27 northeast garden and rear aprons preserve the documented courts of 170-A and 170-B',()=>{
  for(const point of [[1932,859],[2128,977],[2142,1019]] as Point[])assert.ok(paved(...point))
  for(const point of [[1932,850],[2017,975],[2030,984]] as Point[])assert.ok(!paved(...point))
})


test('the documented shrubs sit inside the planted court and the red roof survives every building LOD',()=>{
  for(const [x,z] of damYards27Shrubs){
    assert.ok(inside(x,z,damYards27Bed))
    assert.ok(!paved(x,z))
  }
  const block=buildings.find(b=>b.id===431631595)!
  const {rise,levels,small}=buildingStyle(block)
  const eaves=50+rise*levels+(small?.14:.66)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([block],()=>50,lod)
    assert.ok(group.children.some(mesh=>{
      if(!mesh.isMesh||mesh.material.name!=='plain')return false
      const {position,color}=mesh.geometry.attributes
      for(let i=0;i<position.count;i++){
        if(position.getY(i)>eaves+.6&&color.getX(i)>.18&&color.getX(i)>2*color.getY(i))return true
      }
      return false
    }),`the red roof must keep its sloped profile at LOD ${lod}`)
  }
})

test('Parkovyi 11 keeps its photographed brick and dark plinth at residential scale',()=>{
  const house=buildings.find(b=>b.id===163552846)!
  const style=buildingStyle(house)
  assert.equal(style.brick,true)
  assert.equal(style.levels,4)
  assert.ok(style.survey)
  assert.ok((style.survey[0]&255)>(style.survey[1]&255)+40)
  assert.equal(buildingStyle(buildings.find(b=>b.id===163552837)!).survey,undefined)
})

test('the second filmed courtyard door has independent stairs and supports',()=>{
  const [main,side]=entrances(buildings.filter(b=>b.id===162960849),()=>50)
  assert.ok(main?.steps&&side?.steps)
  assert.equal(side.steps.count,3)
  const at=(u:number,d:number):Point=>[side.x+side.u*u-side.v*d,side.z+side.v*u+side.u*d]
  assert.ok(Math.hypot(side.x-main.x,side.z-main.z)>7)
  for(const d of [.4,1.2,1.5,1.85,2.4])assert.equal(side.blocked(...at(0,d),.32),false)
  assert.ok(side.ground(...at(0,.5),50)>side.ground(...at(0,1.2),50))
  assert.ok(side.ground(...at(0,1.2),50)>side.ground(...at(0,1.55),50))
  for(const u of [-1.32,3.08])assert.ok(side.blocked(...at(u,2.68),.25))
})

for(const lod of [0,1,2] as const)test('the second entrance canopy extends into its court at LOD '+lod,()=>{
  const building=buildings.find(b=>b.id===damYards.damYardsWing)!
  const [,side]=entrances([building],()=>0)
  const group=buildBuildings([building],()=>0,lod)
  let count=0
  group.traverse((m:{isMesh?:boolean;geometry?:{attributes:{position:{array:Float32Array}}}})=>{
    if(!m.isMesh||!m.geometry)return
    const p=m.geometry.attributes.position.array
    for(let i=0;i<p.length;i+=3){
      const dx=p[i]-side.x,dz=p[i+2]-side.z
      const distance=dz*side.u-dx*side.v
      const along=dx*side.u+dz*side.v
      if(distance>2.78&&distance<3.03&&along>-1.51&&along<3.27&&p[i+1]>3.22&&p[i+1]<3.49)count++
    }
  })
  assert.ok(count>=4,'outer roof edge should appear above the second stair')
})

test('the four passport arches remain on the same courtyard wall at each LOD',()=>{
  const building=buildings.find(b=>b.id===damYards.damYardsMainWing)!
  const edge=damYards.damYardsMainRearEdge,[a,b]=[building.p[edge+1],building.p[edge]]
  const width=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/width,v=(b[1]-a[1])/width
  const expected=damYards.damYardsMainDoors(width,Math.round(width/3.44))
  assert.equal(expected.length,4)
  assert.ok(expected[1]>width*.48&&expected[2]<width*.79)
  assert.ok(expected.every((x,i)=>x>1.3&&x<width-1.3&&(i===0||x-expected[i-1]>2.5)))
  for(const lod of [0,1,2] as const){
    const model=buildBuildings([building],()=>0,lod)
    const arches=new Set<number>()
    model.traverse((m:{isMesh?:boolean;geometry?:{attributes:{position:{array:Float32Array}}}})=>{
      if(!m.isMesh||!m.geometry)return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3){
        const dx=p[i]-a[0],dz=p[i+2]-a[1],d=dz*u-dx*v
        if(Math.abs(d-.278)>.006||p[i+1]<2.52||p[i+1]>3.01)continue
        const x=dx*u+dz*v
        expected.forEach((center,bay)=>{if(Math.abs(x-center)<1.22)arches.add(bay)})
      }
    })
    assert.deepEqual(arches,new Set([0,1,2,3]),'all four arch surrounds must remain visible')
  }
})

test('the 05 southwest roofs retain their historic heights at each detail level',()=>{
  for(const [id,levels,rise,extra] of [[901653409,1,3.6,.25],[901653411,2,2.92,1.24]]){
    const block=buildings.find(b=>b.id===id)!
    assert.equal(buildingStyle(block).levels,levels)
    for(const lod of [0,1,2] as const){
      const group=buildBuildings([block],()=>50,lod)
      let peak=-Infinity
      for(const mesh of group.children){
        if(!mesh.isMesh)continue
        const vertices=mesh.geometry.attributes.position
        for(let i=0;i<vertices.count;i++)peak=Math.max(peak,vertices.getY(i))
      }
      assert.ok(Math.abs(peak-(50+levels*rise+.66+extra))<.02,`roof ${id}, LOD ${lod}`)
    }
  }
  assert.equal(buildingStyle(buildings.find(b=>b.id===901653410)!).levels,3)
})

test('the 05 southwest apron and island shrubs keep opposite surface ownership',()=>{
  for(const [x,z] of [[-903,-1142],[-877,-1040]])assert.ok(paved(x,z))
  for(const [x,z] of [[-906,-1150],[-860,-1042]])assert.ok(!paved(x,z))
  const {islands}=damYards.damYardsLobanovskohoCourt
  for(const [x,z] of damYards05Shrubs){
    assert.ok(islands.some(({center,axes})=>Math.hypot(x-center[0],z-center[1])<Math.min(...axes)))
    assert.ok(!paved(x,z))
  }
})

test('the historical Fanatska library has a single stair aligned with its courtyard wall',()=>{
  const library=buildings.find(b=>b.id===1232754014)!
  const approaches=entrances([library],()=>50)
  assert.equal(approaches.length,1)
  const [entry]=approaches
  assert.equal(entry.steps?.edge,1)
  assert.equal(entry.steps?.count,2)
  assert.equal(buildingStyle(library).levels,1)
  const at=(d:number):Point=>[entry.x-d*entry.v,entry.z+d*entry.u]
  assert.ok(Math.abs(entry.ground(...at(.6),50)-50.30)<.01)
  assert.ok(Math.abs(entry.ground(...at(.99),50)-50.15)<.01)
  assert.equal(entry.ground(...at(1.55),50),50)
  assert.equal(entry.blocked(...at(.60),.27),false)
  assert.equal(entry.blocked(...at(.60),.9),true)
  for(const lod of [0,1,2] as const){
    const facade=buildBuildings([library],()=>50,lod)
    let roofPeak=-Infinity
    for(const mesh of facade.children){
      if(!mesh.isMesh)continue
      const coords=mesh.geometry.attributes.position
      for(let i=0;i<coords.count;i++)roofPeak=Math.max(roofPeak,coords.getY(i))
    }
    assert.ok(Math.abs(roofPeak-55.17)<.02,`cone at LOD ${lod}`)
  }
})
