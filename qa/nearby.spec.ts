import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {distance,nearest,World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'
import {Player} from '../src/motion.ts'
import {paths} from '../src/paths.ts'
import type {Face,Vertex} from '../src/masonry.ts'
import {schoolCorner} from '../src/nearby.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const road=(id:number)=>world.city.roads.find(r=>r.id===id)!
const ring=(id:number)=>world.city.buildings.find(b=>b.id===id)!.p
const gap=(p:Point,path:Point[])=>Math.min(...path.slice(1).map((b,i)=>distance(p,nearest(...p,path[i],b))))

test('the school lane keeps a narrow verge at No. 5 with uninterrupted access to Patriotychna',()=>{
  const [a,b]=ring(138150858).slice(4)
  const lane=road(1451573413)
  for(const t of [.04,.18,.46,.79,.97]){
    const p:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    const kerb=gap(p,lane.p)-lane.w*.5
    assert.ok(kerb>3.1&&kerb<4.8,'kerb offset '+kerb+' m')
  }
  assert.ok(gap(lane.p.at(-1)!,road(36577573).p)<.02)
})

test('the opening at No. 4 matches the locally registered municipal sheet without moving the 12 April frontage',()=>{
  const four=ring(164372326),corner=ring(164433990)
  for(const [i,expected] of ([[-45.72,-196.17],[-38.35,-204.82],[-13.37,-184.75],[-20.52,-175.78]] as Point[]).entries()){
    assert.ok(distance(four[i],expected)<.66,'registered corner '+i)
  }
  assert.deepEqual(corner.slice(0,2),city.buildings.find(b=>b.id===164433990)!.p.slice(0,2))
  assert.ok(distance(four[2],ring(138150860)[3])>16)
  assert.deepEqual(city.buildings.find(b=>b.id===164372326)!.p[0],[-39.76,-193.63])
  const span=road(528866315).p
  assert.ok(gap(span[0],road(528866314).p)<.03)
  assert.ok(gap(span.at(-1)!,road(31960621).p)<.03)
})

test('cars clear each side of both revised streets, including the turning approach',()=>{
  const car=new Player(world)
  for(const id of [528866315,1451573413]){
    const line=road(id).p
    for(const [i,[x,z]] of line.slice(1).entries()){
      const [u,v]=line[i],yaw=Math.atan2(x-u,v-z)
      for(const off of [-.71,0,.71])for(let j=0;j<=120;j++){
        const a=u+(x-u)*j/120+Math.cos(yaw)*off
        const b=v+(z-v)*j/120+Math.sin(yaw)*off
        assert.ok(car.free(a,b,true,yaw),id+' at '+[a,b])
      }
    }
  }
})

test('the two courtyard aprons have walkable spurs from the rendered doors to the service lane',()=>{
  let line:Point[]=[]
  const walks:Point[][]=[]
  paths({save(){},restore(){},translate(){},rotate(){},fillRect(){},
    beginPath(){line=[]},moveTo(x:number,z:number){line.push([x,z])},lineTo(x:number,z:number){line.push([x,z])},
    stroke(){walks.push(line)},closePath(){},fill(){}} as unknown as CanvasRenderingContext2D,world)
  for(const [id,edge,t] of [[138150858,2,.15],[138150858,2,.65],[138150858,1,2.5/7],[164372326,3,.25],[164372326,3,.75]]){
    const p=ring(id),a=p[(edge+1)%p.length],b=p[edge]
    const portal:Point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
    const spur=walks.find(path=>distance(path[0],portal)<.02)
    assert.ok(spur,'missing walk to '+portal)
    assert.ok(gap(spur.at(-1)!,road(528866314).p)<.02)
    for(const [i,[x,z]] of spur.slice(1).entries()){
      const [u,v]=spur[i]
      for(let j=0;j<=60;j++){
        const px=u+(x-u)*j/60,pz=v+(z-v)*j/60
        if(distance([px,pz],portal)>.41)assert.ok(!world.wall(px,pz,.36))
      }
    }
  }
})


function cornerGeometry(long:boolean){
  const boxes:number[][]=[],panels:number[][]=[],verts:Vertex[]=[]
  const rooms:number[][]=[]
  const face={
    length:long?48.302:35.683,batches:{glass:{quad(){}},steel:{quad(){}},paint:{quad(){}}},
    vertex(_:unknown,a:Vertex){verts.push(a)},
    box(...args:number[]){boxes.push(args)},panel(...args:number[]){panels.push(args)},
    roomWindow(...args:number[]){rooms.push(args)},
    patina(){},pane(){},poly(...points:Vertex[]){verts.push(...points.slice(0,4))}
  } as unknown as Face
  schoolCorner(face,0,3.55,long,0)
  return {boxes,panels,verts,rooms}
}
test('on both faces only the recessed sashes receive rooms, not the projecting galleries',()=>{
  for(const long of [true,false]){
    const {rooms}=cornerGeometry(long)
    assert.ok(rooms.length>0)
    assert.ok(rooms.every(([,,,,depth])=>depth<.1))
  }
})

test('the corner facing the school has the apron below the arch, then a covered open balcony',()=>{
  const {boxes,panels,verts}=cornerGeometry(true)
  assert.ok(panels.some(([x,y,w,h])=>Math.abs(x-2.29)<.25&&y>3&&y<4&&w>2.92&&h>=1.15))
  assert.ok(boxes.some(([x,y,w,h,d])=>x>8&&x<11&&y>6.11&&w>2&&d>1&&h<.15))
  assert.ok(verts.every(v=>v.every(Number.isFinite)))
})
test('the opposite return has a stacked pair of bays and oculus above the yellow repair',()=>{
  const {boxes,panels,verts}=cornerGeometry(false)
  const pair=boxes.filter(([x,,w,h,d])=>x>25&&x<29&&w>2.2&&h>1.6&&d>.9)
  assert.equal(pair.length,2)
  assert.ok(pair[1][1]-pair[0][1]>3)
  assert.ok(panels.some(([x,y,w,h])=>x>24&&y<1&&w>8&&h>2.6))
  assert.ok(verts.filter(([,y,d])=>y>11.31&&d>.4).length>80)
  assert.ok(verts.every(v=>v.every(Number.isFinite)))
})

test('both photographed loggias use cladding and the second has horizontal seams',()=>{
  const {panels,boxes}=cornerGeometry(true)
  const rows=panels.filter(([x,y,w,h])=>x<19&&y>3&&y<4&&w>2.92&&h>=1.15)
  assert.equal(rows.length,2)
  assert.ok(rows[1][0]-rows[0][0]>14)
  assert.ok(boxes.filter(([x,y,w])=>x>15&&x<18&&y>3.21&&y<4.55&&w>2.9).length>=7)
})
