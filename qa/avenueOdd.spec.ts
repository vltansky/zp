import assert from 'node:assert/strict'
import test from 'node:test'
import city from '../data/city.json' with {type:'json'}
import {avenueOddWalls, avenueOddBays, avenueOddFront} from '../src/avenueOdd.ts'
import type {Face} from '../src/masonry.ts'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {Building,City} from '../src/types.ts'

test('the photographed odd-side shopfronts resolve to their outward building walls',()=>{
  const buildings=city.buildings as Building[]
  for(const [id,edges] of [[114432057,[1]],[163559970,[1,5]],[163557387,[1]]] as const){
    const building=buildings.find(b=>b.id===id)!
    const walls=avenueOddWalls.get(id)
    assert.deepEqual(walls?.map(wall=>wall.edge),edges)
    for(const wall of walls!){
      const [ax,az]=building.p[wall.edge],[bx,bz]=building.p[(wall.edge+1)%building.p.length]
      const length=Math.hypot(bx-ax,bz-az)
      const bays=avenueOddBays(wall,length)
      assert.ok(bays.length>0)
      let last=0
      for(const {left,right} of bays){
        assert.ok(left>=last&&right>left&&right<=length)
        last=right
      }
    }
  }
  assert.equal(avenueOddWalls.has(91461846),false)
  assert.equal(avenueOddWalls.has(87150230),false)
})

test('the photographed entrances retain glazing and signs through every LOD',()=>{
  for(const [id,walls] of avenueOddWalls){
    const building=(city.buildings as Building[]).find(b=>b.id===id)!
    for(const wall of walls){
      const [end,start]=[building.p[wall.edge],building.p[(wall.edge+1)%building.p.length]]
      const counts=[]
      for(const lod of [0,1,2]){
        const [x,z]=start
        const len=Math.hypot(end[0]-x,end[1]-z)
        const draws={wall:0,glass:0,sign:0}
        const face={
          x,z,u:(end[0]-x)/len,v:(end[1]-z)/len,length:len,
          batches:{glass:{quad:()=>draws.glass++}},
          vertex(){},lightStrip(){},
          panel:()=>draws.wall++,box:()=>draws.wall++,poly:()=>draws.wall++,text:()=>draws.sign++
        } as unknown as Face
        avenueOddFront(face,id,wall.edge,lod,()=>0)
        assert.ok(draws.glass>0)
        if(wall.edge===5||id===163557387||id===114432057)assert.ok(draws.sign>0)
        counts.push(draws.wall)
      }
      assert.ok(counts[0]>counts[1])
      assert.equal(counts[1],counts[2])
    }
  }
})

test('the reconstructed shop entrances and avenue lanes remain accessible',()=>{
  const world=new World(city as City),player=new Player(world)
  for(const [id,walls] of avenueOddWalls){
    const building=world.city.buildings.find(b=>b.id===id)!
    for(const wall of walls){
      const [end,start]=[building.p[wall.edge],building.p[(wall.edge+1)%building.p.length]]
      const len=Math.hypot(end[0]-start[0],end[1]-start[1])
      const u=(end[0]-start[0])/len,v=(end[1]-start[1])/len
      for(const {left,right} of avenueOddBays(wall,len)){
        const offsets=id===114432057?[1.15,2.35,4.35,6.4,9.4]:[1.15,1.6,2.35]
        for(const normal of offsets){
          const at=(left+right)/2
          assert.ok(player.free(start[0]+u*at-v*normal,start[1]+v*at+u*normal,false),`walk at ${id}/${wall.edge} ${normal}m`)
        }
      }
      const x=(start[0]+end[0])/2-v*22,z=(start[1]+end[1])/2+u*22
      const {q,edge}=world.street(x,z,false,true)
      assert.equal(edge?.r.name,'Соборний проспект')
      for(const a of [-4,0,4])assert.ok(player.free(q[0]+u*a,q[1]+v*a,true,Math.atan2(u,-v)),`drive at ${id} ${a}m`)
    }
  }
})
