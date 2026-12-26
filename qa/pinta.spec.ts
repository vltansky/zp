import {importSource} from './mount.mjs'
import {entrances} from '../src/entrances.ts'
import test from 'node:test'
import {finish} from '../src/startupWork.ts'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Batch} from '../src/street.ts'
import type {Face} from '../src/masonry.ts'
import {World,distance,inside,nearest} from '../src/geography.ts'
import {shopfronts,walls} from '../src/storefronts.ts'
import {cafes,cafeItems} from '../src/cafes.ts'
import {paved} from '../src/groundGrid.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {pintaPavilion} from '../src/pintaPavilion.ts'
import {pintaGarden} from '../src/pintaGrounds.ts'
import {at,local,borders,planter,pavilion,avenueDoor,hallDoor,stair,fountain,walks,gardenTrees,gardenSeats,pintaBuilding,pintaTables} from '../src/pintaPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const blocked=buildLandmarkObstacles(city)
const house=city.buildings.find(b=>b.id===pintaBuilding)!
const pinta=cafes.find(c=>c.id==='pinta')!
// OSM node 1013320906 «Пинта» (2016-07-21) and fountain node 4641522232.
const node:Point=[(35.1145076-35.11)*74800,(47.85-47.8520676)*111180]

test('the historical pub pin belongs to 171 near its corner with 169',()=>{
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
  const texts:{str:string;y:number;d:number;face:number}[]=[],calls={plain:0,sign:0,timber:0,linen:0}
  let faces=0
  const face=(a:Point,b:Point)=>{
    const id=faces++,length=Math.hypot(b[0]-a[0],b[1]-a[1])
    return {x:a[0],z:a[1],u:(b[0]-a[0])/length,v:(b[1]-a[1])/length,length,batches:{plain:'plain',sign:'sign',glass:{quad:()=>{}},linen:{quad:()=>calls.linen++},timber:{quad:()=>calls.timber++}},
      glow:()=>calls.sign++,vertex:()=>{},pane:()=>calls.plain++,
      box:()=>calls.plain++,poly:()=>calls.plain++,panel:()=>calls.plain++,lightStrip:()=>calls.sign++,
      text:(str:string,_x:number,y:number,_h:number,d:number)=>{calls.sign++;texts.push({str,y,d,face:id})}
    } as unknown as Face
  }
  return {texts,calls,face}
}

test('the brewery has one two-line sign at the entrance and uses shared facade batches',()=>{
  const near=recorder()
  pintaPavilion(pintaBuilding,near.face,world.height.bind(world),0)
  assert.equal(near.texts.map(t=>t.str).join(''),'ПИНТАПИВОВАРНЯ')
  for(const row of [near.texts.slice(0,5),near.texts.slice(5)]){
    assert.ok(row[Math.floor(row.length/2)].y>row[0].y+.1)
    assert.equal(row[0].y,row.at(-1)!.y)
  }
  assert.equal(new Set(near.texts.map(t=>t.face)).size,1)
  assert.ok(near.texts.every(t=>t.d<.6))
  const far=recorder()
  pintaPavilion(pintaBuilding,far.face,world.height.bind(world),2)
  assert.equal(far.texts.map(t=>t.str).join(''),'ПИНТА')
  assert.ok(near.calls.timber>300)
  assert.equal(far.calls.timber,0)
  assert.ok(near.calls.linen>0)
  assert.equal(far.calls.linen,0)
  assert.ok(far.calls.plain<near.calls.plain/4)
  const none=recorder()
  pintaPavilion(house.id+1,none.face,world.height.bind(world),0)
  assert.equal(none.calls.plain+none.calls.sign,0)
})

test('the terrace faces the avenue while leaving enough pavement along its front',()=>{
  const {from,to,depth}=pavilion
  for(const u of [from,(from+to)/2,to])for(const v of [-depth,-depth/2,-.1]){
    const p=at(u,v)
    assert.ok(!inside(...p,house.p),`${u},${v} inside 171`)
    const street=world.street(...p,false,true)
    assert.ok(!street.edge||street.d>street.edge.r.w/2+1,`${u},${v} on ${street.edge?.r.id}`)
  }
})

test('the open forecourt is paved from the stair to the frontage of 169',()=>{
  for(const [u0,u1,v0,v1] of walks)assert.ok(paved(...at((u0+u1)/2,(v0+v1)/2)))
  for(const [u,v] of [[3,1],[8,5],[16,5],[21,5],[28,7],[34,4],[6,29],[28,29]])assert.ok(paved(...at(u,v)))
  for(const [u,v] of gardenTrees)assert.ok(!world.wall(...at(u,v),.65),`tree ${u},${v}`)
})

test('the rails, stair, tables and basin are solid with free approaches on both sides',()=>{
  const hit=(u:number,v:number,r=.3)=>blocked(...at(u,v),r)
  assert.ok(hit(-25,-pavilion.depth))
  assert.ok(hit(pavilion.to,-2))
  assert.ok(hit(stair.u,-stair.depth/2))
  assert.ok(hit(...local(fountain)))
  assert.ok(hit(planter.u,planter.v))
  assert.ok(hit(planter.u+planter.r-.02,planter.v,.05))
  assert.ok(!hit(planter.u+planter.r+.4,planter.v))
  for(const [u,v] of pintaTables)assert.ok(hit(u,v))
  const route=(points:Point[])=>{
    for(let i=1;i<points.length;i++){
      const [a,b]=[points[i-1],points[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25)
      for(let k=0;k<=n;k++){
        const u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n
        const label=`${u.toFixed(2)},${v.toFixed(2)}`
        assert.ok(!hit(u,v,.3),`blocked at ${label}`)
        assert.ok(!world.wall(...at(u,v),.3),`wall at ${label}`)
      }
    }
  }
  route([[-29,-6.5],[32,-6.5]])
  route([[(avenueDoor.from+avenueDoor.to)/2,-6.5],[hallDoor.u,-.55]])
  route([[1,-6.5],[1,2],[5,2],[5,28]])
  route([[29,-6.5],[28,28]])
})

test('the grounds cull seats at distance and retain the trees in their owning cell',()=>{
  const inCell=(x:number,z:number)=>x>=256&&x<384&&z>=-256&&z<-128
  const seats:Point[]=[],trees:Point[]=[]
  const bench=(x:number,z:number)=>seats.push([x,z])
  const tree=(x:number,z:number)=>trees.push([x,z])
  const batch={block:()=>{}} as unknown as Batch
  pintaGarden(batch,world,0,inCell,bench,tree)
  assert.deepEqual(seats,gardenSeats.map(([u,v])=>at(u,v)))
  assert.deepEqual(trees,gardenTrees.map(([u,v])=>at(u,v)).filter(([x,z])=>inCell(x,z)))
  const near=trees.length
  pintaGarden(batch,world,2,inCell,bench,tree)
  assert.equal(seats.length,gardenSeats.length)
  assert.equal(trees.length,2*near)
})

test('the unmapped counter is not generated from the historical cafe point at 169',()=>{
  const details=[...world.cells.values()].flatMap(cell=>cell.details)
  assert.ok(!details.some(d=>d.id==='terrace/442489297'))
})

test('the historic pub at 169 faces a continuous paved aisle between solid borders',()=>{
  const pubs=city.items.filter(i=>i.retail==='pub'&&i.node===442085471)
  assert.equal(pubs.length,1)
  const fronts=[...shopfronts.get(city.buildings.find(b=>b.id===176074424)!)!.values()].flat()
  assert.ok(fronts.some(f=>f.name==="ПриватБанк"))
  assert.ok(!fronts.some(f=>"node" in f.source&&f.source.node===442085471))
  const [u]=local(pubs[0].p)
  for(let v=1;v<=29;v+=.25){
    for(const offset of [-1,0,1]){
      const p=at(u+offset,v)
      assert.ok(paved(...p)&&!blocked(...p,.3)&&!world.wall(...p,.3),String(p))
    }
  }
  for(const [a,b,c,d] of borders){
    assert.ok(blocked(...at((a+b)/2,(c+d)/2),.2))
  }
  const approach=entrances(city.buildings,world.height.bind(world)).find(a=>a.buildingId===176074424&&a.solids.length===4)!
  assert.ok(approach)
  assert.ok(approach.blocked(...at(u,30.95),.2))
  assert.ok(!approach.blocked(...at(u,29),.2))
})

test('the streamed terrace keeps fabric and wood UVs only where they are visible',async()=>{
  const {packBuildings,unpackBuildings}=await importSource(`
    export {packBuildings,unpackBuildings} from './src/buildingBuffers.ts'
  `)
  for(const lod of [0,1,2]){
    const transfer:ArrayBuffer[]=[]
    const packed=packBuildings(world,{buildings:[house]},lod,transfer)
    const group=finish(unpackBuildings(structuredClone(packed,{transfer})))
    for(const material of ['linen','timber']){
      const mesh=group.children.find((m:{material?:{name:string}})=>m.material?.name===material)
      if(lod===2||lod===1&&material==='linen'){assert.ok(!mesh);continue}
      assert.ok(mesh,material)
      const {position,uv}=mesh.geometry.attributes
      assert.ok(position.array.every(Number.isFinite))
      assert.equal(uv.count,position.count)
      assert.ok(uv.array.every(Number.isFinite))
      assert.ok(uv.array.some((n:number)=>n>1))
    }
  }
})
