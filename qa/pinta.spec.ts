import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Face} from '../src/masonry.ts'
import type {Batch,Blocker} from '../src/street.ts'
import {World,distance,inside,nearest} from '../src/geography.ts'
import {shopfronts,walls} from '../src/storefronts.ts'
import {cafes,cafeItems} from '../src/cafes.ts'
import {paved} from '../src/groundGrid.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {pintaPavilion} from '../src/pintaPavilion.ts'
import {pintaGarden} from '../src/pintaGrounds.ts'
import {at,local,pavilion,gardenDoor,avenueDoor,hallDoor,fountain,beds,walks,gardenTrees,gardenSeats,gardenLamps,pintaBuilding,pintaTables} from '../src/pintaPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const blocked=buildLandmarkObstacles(city)
const house=city.buildings.find(b=>b.id===pintaBuilding)!
const pinta=cafes.find(c=>c.id==='pinta')!
// OSM node 1013320906 «Пинта» (2016-07-21) and fountain node 4641522232.
const node:Point=[(35.1145076-35.11)*74800,(47.85-47.8520676)*111180]

test('Пинта sits at the north-east end of 171 facing the garden, not on the avenue front',()=>{
  assert.equal(pinta.building,pintaBuilding)
  assert.ok(distance(pinta.p!,node)<11,'within the OSM node accuracy')
  const end=walls(house).find(w=>w.a===house.p[10]&&w.end===house.p[9])!
  assert.ok(end,'end wall between the avenue corner and the yard')
  assert.ok(inside(...pinta.p!,house.p))
  assert.ok(distance(pinta.p!,nearest(...pinta.p!,end.a,end.end))<.5)
  const avenue=walls(house).find(w=>w.a===house.p[9])!
  assert.ok(distance(pinta.p!,nearest(...pinta.p!,avenue.a,avenue.end))>8)
  // The frame is the end wall itself: u=0 along it, the corner at v=0.
  for(const [i,v] of [[9,0],[10,end.length]] as const){
    const [u,w]=local(house.p[i])
    assert.ok(Math.abs(u)<.02&&Math.abs(w-v)<.05)
  }
  assert.ok(distance(fountain,[346.35,-217.03])<.05)
})

test('there is no leftover Пинта sign on any generated shopfront',()=>{
  assert.equal(cafeItems(city.items,city.buildings).filter(i=>i.name==='Пинта').length,0)
  for(const b of city.buildings)for(const list of shopfronts.get(b)?.values()??[])
    assert.ok(list.every(f=>f.name!=='Пинта'),String(b.id))
})

function recorder(){
  const texts:{str:string;y:number;d:number;face:number}[]=[],calls={plain:0,sign:0}
  let faces=0
  const face=(a:Point,b:Point)=>{
    const id=faces++,length=Math.hypot(b[0]-a[0],b[1]-a[1])
    return {x:a[0],z:a[1],u:(b[0]-a[0])/length,v:(b[1]-a[1])/length,length,batches:{plain:'plain',sign:'sign'},
      box:()=>calls.plain++,poly:()=>calls.plain++,panel:()=>calls.plain++,lightStrip:()=>calls.sign++,
      text:(str:string,_x:number,y:number,_h:number,d:number)=>{calls.sign++;texts.push({str,y,d,face:id})}
    } as unknown as Face
  }
  return {texts,calls,face}
}

test('the pavilion carries three lit Пинта boards and draws only into shared facade batches',()=>{
  const near=recorder()
  pintaPavilion(pintaBuilding,near.face,world.height.bind(world),0)
  assert.deepEqual(near.texts.map(t=>t.str),['Пинта','Пинта','Пинта'])
  // Avenue side, garden front and the board on the wall above the roof.
  assert.equal(new Set(near.texts.map(t=>t.face)).size,2)
  assert.ok(near.texts.some(t=>t.d>pavilion.depth))
  const far=recorder()
  pintaPavilion(pintaBuilding,far.face,world.height.bind(world),2)
  assert.equal(far.texts.length,2)
  assert.ok(far.calls.plain<near.calls.plain/4)
  const none=recorder()
  pintaPavilion(house.id+1,none.face,world.height.bind(world),0)
  assert.equal(none.calls.plain+none.calls.sign,0)
})

test('the pavilion floor follows the grade and stays off the avenue carriageway',()=>{
  const {depth,from,to}=pavilion
  for(const u of [0,depth/2,depth])for(const v of [from,(from+to)/2,to]){
    const p=at(u,v)
    if(u>0)assert.ok(!inside(...p,house.p),`${u},${v} inside 171`)
    const street=world.street(...p,false,true)
    assert.ok(!street.edge||street.d>street.edge.r.w/2+1,`${u},${v} on ${street.edge?.r.id}`)
  }
})

test('walks are paved, beds are lawn, trees and seats keep to their surfaces',()=>{
  for(const [u0,u1,v0,v1] of walks)assert.ok(paved(...at((u0+u1)/2,(v0+v1)/2)))
  const bed=(u:number,v:number)=>beds.some(([u0,u1,v0,v1])=>u>u0&&u<u1&&v>v0&&v<v1)
  for(const [u0,u1,v0,v1] of beds)assert.ok(!paved(...at((u0+u1)/2,(v0+v1)/2)))
  for(const [u,v] of gardenTrees){
    assert.ok(bed(u,v),`tree ${u},${v}`)
    assert.ok(!world.wall(...at(u,v),1))
  }
  for(const [u,v] of [...gardenSeats,...gardenLamps]){
    assert.ok(paved(...at(u,v)),`${u},${v} off the walks`)
    assert.ok(!bed(u,v))
  }
  // The surveyed 15 m crown at 348.8,-204.8 stands in the first bed.
  assert.ok(bed(...local([348.8,-204.8])))
})

test('collision closes the balustrade, railed beds, tables and basin but keeps every walk open',()=>{
  const hit=(u:number,v:number,r=.3)=>blocked(...at(u,v),r)
  // Balustrade and railings are solid.
  assert.ok(hit(pavilion.depth,3))
  assert.ok(hit(pavilion.depth,12))
  assert.ok(hit(1,pavilion.from))
  assert.ok(hit(10.6,8))
  assert.ok(hit(16,1))
  assert.ok(hit(...fountainUV()))
  for(const [u,v] of pintaTables)assert.ok(hit(u,v))
  // From the avenue through the garden opening to the hall door, and in from the avenue side.
  const route=(points:[number,number][])=>{
    for(let i=1;i<points.length;i++){
      const [a,b]=[points[i-1],points[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25)
      for(let k=0;k<=n;k++){
        const u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n
        assert.ok(!hit(u,v,.28),`blocked at ${u.toFixed(2)},${v.toFixed(2)}`)
        assert.ok(u<.3||!world.wall(...at(u,v),.28),`wall at ${u.toFixed(2)},${v.toFixed(2)}`)
      }
    }
  }
  const side=(avenueDoor.from+avenueDoor.to)/2
  assert.ok(gardenDoor.from<7.11&&gardenDoor.to>7.11)
  route([[8,-.2],[10.2,1.4],[10.2,9.5],[7.2,9.5],[6.6,7.4],[4.5,6.8],[1,hallDoor.v],[.5,hallDoor.v]])
  route([[side,-.3],[side,2],[4.9,8],[1,hallDoor.v]])
  route([[23.5,-.3],[23.5,29]])
  route([[1,17.5],[27,17.5]])
})

function fountainUV(){return local(fountain)}

test('garden furniture lands on the grade with lamps, bins and solid stems',()=>{
  const stamps:number[][]=[],blocks:Blocker[]=[],lamps:{y:number}[]=[],seats:number[][]=[],trees:number[][]=[]
  const batch={block:(x:number,y:number,z:number)=>stamps.push([x,y,z]),stamp:()=>{},shadow:()=>{},rod:()=>{}} as unknown as Batch
  const inCell=(x:number,z:number)=>x>=256&&x<384&&z>=-256&&z<-128
  pintaGarden(batch,world,0,blocks,lamps as never,inCell,(x,z,a)=>seats.push([x,z,a]),(x,z,h)=>trees.push([x,z,h]))
  assert.equal(seats.length,gardenSeats.length)
  assert.equal(trees.length,gardenTrees.length)
  assert.equal(lamps.length,gardenLamps.length)
  for(const [x,z,a] of seats){
    const [u,v]=local([x,z]),[,,fu,fv]=gardenSeats.find(([su,sv])=>Math.hypot(su-u,sv-v)<.01)!
    // drawBench faces (sin a, cos a).
    const [lu,lv]=local([x+Math.sin(a),z+Math.cos(a)])
    assert.ok(Math.hypot(lu-u-fu,lv-v-fv)<.01)
  }
  for(const [x,y,z] of stamps)assert.ok(y>world.height(x,z)-.1&&y<world.height(x,z)+4.5,`${x},${z} floats`)
  for(const lamp of lamps)assert.ok(lamp.y>66&&lamp.y<73)
  assert.ok(blocks.length>=gardenLamps.length+2)
  // Outside the cell nothing is drawn.
  const none:number[][]=[]
  pintaGarden({block:()=>none.push([])} as unknown as Batch,world,0,[],[],()=>false,()=>none.push([]),()=>none.push([]))
  assert.equal(none.length,0)
})
