import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,inside,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import * as p from '../src/khortytsia/plans/museumGreen.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const props:[string,readonly p.Prop[],number][]=[
  ['cart',p.carts,1.3],['cannon',p.cannons,.6],['barrel',p.barrels,.3],['log seat',p.logSeats,.2],['souvenirs',p.souvenirTables,.4],
  ['lantern',p.lanterns,.1],['millstones',[p.millstones],.6],['tavern table',p.tavernTables,.7],['rail',p.hitchRails,.1],
  ['pots',[p.pots],.24],['anvil',[p.anvil],.28],['trough',[p.trough],.26],['firewood',p.woodpiles,.24],
  ['vendor cart',[p.vendorCart],.95],['court bench',p.courtBenches,.24],['cross',[p.koloCross],.5],['amulet',p.amulets,.5],
  ['circle bench',p.koloBenches,.24],['bin',p.koloBins,.27],['stele',p.stelae,.4],['trail bench',p.trailBenches,.24]]

test('props stand on dry ground, outside walls and clear of the mapped paths',()=>{
  const bad:string[]=[]
  for(const [name,list,r] of props)for(const [x,z] of list){
    const at=`${name} ${x.toFixed(1)},${z.toFixed(1)}`
    if(w.wet(x,z))bad.push(at+' wet')
    for(const b of w.city.buildings){
      if(Math.abs(b.p[0][0]-x)+Math.abs(b.p[0][1]-z)>150)continue
      const gap=Math.min(...b.p.map((a,i)=>distance([x,z],nearest(x,z,a,b.p[(i+1)%b.p.length]))))
      if(inside(x,z,b.p)||gap<r)bad.push(`${at} building ${b.id} ${gap.toFixed(2)}`)
    }
    for(const e of w.near(x,z).edges){
      const gap=distance([x,z],nearest(x,z,e.a,e.b))-r-e.r.w/2
      if(gap<.1)bad.push(`${at} way ${e.r.id} ${gap.toFixed(2)}`)
    }
  }
  assert.deepEqual(bad,[])
})

test('every mapped path through the Sich and past the circle stays walkable',()=>{
  const blocked=buildLandmarkObstacles(w.city)
  const ways=[426011447,763037598,763037600,426011446,426010242,87409269,340929525,502444638]
  const shut:string[]=[]
  for(const id of ways){
    const line=w.city.roads.find(r=>r.id===id)!.p
    for(let i=1;i<line.length;i++){
      const [a,b]=[line[i-1],line[i]],n=Math.ceil(distance(a,b)/.5)
      for(let k=0;k<=n;k++){
        const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n
        for(const [,list] of props)for(const q of list)
          if(Math.hypot(q[0]-x,q[1]-z)<2.5&&blocked(x,z,.3))shut.push(`${id} ${x.toFixed(1)},${z.toFixed(1)}`)
      }
    }
  }
  assert.deepEqual([...new Set(shut)],[])
})

test('counts and marks follow the guide and OSM',()=>{
  assert.equal(p.amulets.length,7)
  assert.ok(p.stelae.length>=5&&p.stelae.length<=9)
  assert.ok(distance([p.millstones[0],p.millstones[1]],[-2687.78,-845.87])<.1)
  assert.ok(distance([p.kolo.x,p.kolo.z],[-3220,-1115])<30,'guide mark')
  const {x,z,radius}=p.kolo
  const heights=Array.from({length:16},(_,i)=>w.height(x+radius*Math.cos(i*Math.PI/8),z+radius*Math.sin(i*Math.PI/8)))
  assert.ok(Math.max(...heights)-Math.min(...heights)<2,'level clearing')
})
