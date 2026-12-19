import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {inArea,isDrive,nearest} from '../src/geography.ts'
import {player,world} from './passageGeometry.mjs'
import type {Area,Building,City,Point,Road} from '../src/types.ts'
import type {Door} from '../src/doorPlan.ts'

const original:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('the two courtyard aprons connect to the service road and leave the open courtyards green',()=>{
  const road:Road=world.city.roads.find((r:Road)=>r.id===37136000)!
  const samples:[number,Point[],Point[]][]=[
    [176074424,[[307,-193.35],[319,-183.4],[326,-178],[332,-173.5]],[[314,-180],[342,-169]]],
    [52501585,[[414,-140],[417,-142],[424,-136],[430,-132],[436,-127],[442,-122]],[[422,-127],[398,-134]]]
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
