import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {inArea,isDrive,nearest} from '../src/geography.ts'
import {buildBuildings,player,world} from './passageGeometry.mjs'
import type {Area,Building,City,Point,Road} from '../src/types.ts'
import type {Mesh,Material} from 'three'
import type {Door} from '../src/doorPlan.ts'

const original:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('the two courtyard aprons connect to the service road and leave the open courtyards green',()=>{
  const road:Road=world.city.roads.find((r:Road)=>r.id===37136000)!
  const samples:[number,Point[],Point[]][]=[
    [176074424,[[307,-193.35],[319,-183.4],[326,-178],[332,-173.5]],[[314,-180],[342,-169]]],
    [52501585,[[414,-140],[417,-142],[424,-136],[430,-132],[436,-127],[440,-121.5]],[[422,-127],[398,-134]]]
  ]
  for(const [id,inside,outside] of samples){
    const apron:Area=world.city.areas.find((a:Area)=>a.id===-id)
    assert.equal(apron?.surface,'asphalt',String(id))
    assert.ok(apron.p.some(p=>road.p.slice(1).some((b,i)=>{
      const [x,z]=nearest(...p,road.p[i],b)
      return Math.hypot(x-p[0],z-p[1])<road.w/2
    })),String(id))
    for(const p of inside){
      assert.ok(inArea(...p,apron),p.join(', '))
      assert.ok(player.free(...p,false),p.join(', '))
    }
    for(const p of outside)assert.ok(!inArea(...p,apron),p.join(', '))
  }
})

test('the inner service roads and 3-A footway preserve their mapped lines and clearances',()=>{
  for(const id of [37136000,304051031,516076224,1451573418,1451573421,1451573422,529064373,516076219,516076220]){
    const road:Road=world.city.roads.find((r:Road)=>r.id===id)!
    assert.deepEqual(road,original.roads.find(r=>r.id===id))
    const drive=isDrive(road)
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[u,v]=road.p[i]
      const dx=u-x,dz=v-z,count=Math.ceil(Math.hypot(dx,dz)/.5)
      const yaw=Math.atan2(dx,-dz)
      for(let k=0;k<=count;k++){
        const p:Point=[x+dx*k/count,z+dz*k/count]
        assert.ok(player.free(...p,false),`${id} foot ${p}`)
        if(drive)for(const heading of [yaw,yaw+Math.PI]){
          assert.ok(player.free(...p,true,heading,true),`${id} car ${p}`)
        }
      }
    }
  }
})

test('both mapped doors of 3-A and all four steps at 1/5 remain reachable',()=>{
  for(const line of [[[56.28,-230.64],[55.47,-231.11]],[[37.4,-241.83],[41.48,-238.73]]] as [Point,Point][]){
    const [[x,z],[u,v]]=line
    for(let k=0;k<=16;k++)assert.ok(player.free(x+(u-x)*k/16,z+(v-z)*k/16,false),line.join(' to '))
  }
  const house:Building=world.city.buildings.find((b:Building)=>b.id===312042783)!
  const doors:Door[]=world.doors.get(house)??[]
  assert.equal(doors.length,4)
  for(const {p:[x,z],to} of doors){
    assert.ok(to)
    const dx=to[0]-x,dz=to[1]-z,dist=Math.hypot(dx,dz)
    for(let d=.75;d<=4;d+=.25)assert.ok(player.free(x+d*dx/dist,z+d*dz/dist,false),`${x},${z} at ${d}m`)
  }
})

test('heritage plans resolve the inner flights without blocking the courtyard carriageway',()=>{
  const expected=new Map([[52501585,3],[176074424,2],[91461846,2]])
  for(const [id,count] of expected){
    const flights=world.approaches.filter((a:{buildingId:number;steps?:unknown})=>a.buildingId===id&&a.steps)
    assert.equal(flights.length,count,String(id))
    for(const a of flights){
      const point=(d:number):Point=>[a.x-a.v*d,a.z+a.u*d]
      const toe=a.steps.landing+.34*a.steps.count
      for(let d=.55;d<toe+1;d+=.16)assert.ok(player.free(...point(d),false),`${id} approach ${point(d)}`)
      assert.ok(Math.abs(world.ground(...point(.22))-a.floor)<.005,String(id))
      if(a.steps.count>2)assert.ok(world.ground(...point(.22))>world.ground(...point(toe+.1))+.28)
    }
  }
})

test('the low stone flowerbed is solid beside the playable Pravdy lane',()=>{
  assert.equal(world.wall(-8.075,-229.25,.26),true)
  const lane:Road=world.city.roads.find((r:Road)=>r.id===516076219)!
  const [a,b]=lane.p.slice(-2)
  const yaw=Math.atan2(b[0]-a[0],a[1]-b[1])
  for(let t=.1;t<=.9;t+=.05){
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
    assert.ok(player.free(x,z,true,yaw,true),String([x,z]))
  }
})


test('all surveyed courtyard portals and the cinema hall survive the architectural LODs',()=>{
  for(const id of [52501585,176074424,91461846]){
    const house:Building=world.city.buildings.find((b:Building)=>b.id===id)!
    for(const lod of [0,1,2] as const){
      const group=buildBuildings([house],world.height,lod,world.doors)
      const meshes=group.children as Mesh<import('three').BufferGeometry,Material>[]
      const glass=meshes.find(child=>child.material.name==='glass')
      const p=glass?.geometry.attributes.position.array
      assert.ok(p?.length,`${id} glass at LOD ${lod}`)
      for(const a of world.approaches.filter((a:{buildingId:number;steps?:unknown})=>a.buildingId===id&&a.steps)){
        const x=a.x-a.v*.148,z=a.z+a.u*.148
        let found=false
        for(let i=0;i+11<p.length;i+=12){
          if(Math.hypot((p[i]+p[i+3])/2-x,(p[i+2]+p[i+5])/2-z)<.003&&
            Math.abs(p[i+7]-p[i+1]-.44)<.004)found=true
        }
        assert.ok(found,`${id} portal at ${x},${z} at LOD ${lod}`)
      }
      if(id!==52501585)continue
      const buffer=meshes.find(child=>child.material.name==='plain')!.geometry.attributes.position.array
      const end:Area={type:'pedestrian',p:[house.p[4],house.p[5],house.p[6],house.p[7]]}
      const rearHeight=[]
      for(let i=0;i<buffer.length;i+=3){
        const [x,y,z]=[buffer[i],buffer[i+1],buffer[i+2]]
        const [u,v]=nearest(x,z,house.p[4],house.p[7])
        if(inArea(x,z,end)&&Math.hypot(x-u,z-v)>3&&y>world.height(x,z)+4)rearHeight.push(y)
      }
      assert.ok(rearHeight.length>0&&Math.max(...rearHeight)<world.height(392,-139)+11,`cinema roof at LOD ${lod}`)
    }
  }
})
