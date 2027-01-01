import assert from 'node:assert/strict'
import test from 'node:test'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {Player} from '../src/motion.ts'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'

const {world}=packedWorld

test('Borodynskyi retail entrances face the public frontage and keep their landing at every distance',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    export function sample(building,elevation,lod){
      const b=batches(),doors=[],roofs=[]
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id)?.replace?.({building,b,elevation,lod,cap:(_,ring,y)=>roofs.push(y)})
      return {ok,doors,roofs,glass:b.glass.positions.length,sign:b.sign.positions.length}
    }`)
  for(const [id,edge] of [[154151550,6],[154151525,2],[162870687,7],[890594707,1],[154151544,5],[154151528,1]] as const){
    const b=world.city.buildings.find(b=>b.id===id)!
    const [x,z]=b.p[edge],[u,v]=b.p[(edge+1)%b.p.length],w=Math.hypot(u-x,v-z)
    for(const lod of [0,1,2]){
      const view=sample(b,world.height,lod)
      assert.equal(view.ok,true,String(id))
      assert.ok(view.glass>0&&view.roofs.length===1&&Number.isFinite(view.roofs[0]))
      const roof=roofTop(world,b)
      assert.ok(Math.abs(roof.eaves-view.roofs[0])<.001,String(id))
      if(id===162870687)assert.equal(roofDeck(b,roof),undefined)
      if(id!==890594707)assert.ok(view.sign>0)
      assert.equal(view.doors.length,lod?0:1)
      if(id===154151525)assert.equal(view.sign,5*2*4*3,'VARUS letters and their edges')
      for(const d of view.doors){
        if(id===154151525)assert.deepEqual([d.kind,d.name],['shop','VARUS'])
        assert.ok(Math.abs(d.nx-(v-z)/w)<.001&&Math.abs(d.nz+(u-x)/w)<.001)
        assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.25),String(id))
        for(let s=.35;s<4;s+=.25)assert.ok(!world.wall(d.x+s*d.nx,d.z+s*d.nz,.28),id+' '+s)
      }
    }
  }
})

test('the school oval is asphalt without guessed goals, and the shop rows leave the service lanes clear',()=>{
  const pitch=world.city.details?.find(d=>d.id==='osm/w163568128')
  assert.equal(pitch?.surface,'asphalt')
  assert.equal(pitch?.sport,undefined)
  for(const id of [-162870687,-154151544,-154151550]){
    const lot=world.city.areas.find(a=>a.parking?.id===id)!
    assert.ok(lot?.parking?.cars.length,String(id))
    for(const [x,z,yaw] of lot.parking.cars){
      for(const end of [-2.25,2.25]){
        const {d,edge}=world.street(x+end*Math.cos(yaw),z-end*Math.sin(yaw),false,true)
        assert.ok(!edge||d>edge.r.w/2+1)
      }
      assert.ok(world.near(x,z).parked.some(p=>p.x===x&&p.z===z),String([id,x,z]))
      assert.ok(world.wall(x,z,.22))
    }
  }
})

test('a walker reaches the Kontynent landing and returns between the parking rows',()=>{
  const entry=world.approaches.find(a=>a.buildingId===154151550)!
  const {x,z,u,v}=entry,player=new Player(world)
  player.place({...world.city.places[0],p:[x-11*v,z+11*u],target:[x,z]})
  for(let i=0;i<360;i++)player.tick(1/60,1,0,false,false,false)
  assert.ok(Math.hypot(player.x-x,player.z-z)<.75)
  assert.ok(Math.abs(player.y-entry.floor)<.04)
  for(let i=0;i<160;i++)player.tick(1/60,-1,0,false,false,false)
  assert.ok(Math.hypot(player.x-x,player.z-z)>5)
  assert.ok(Math.abs(player.y-world.ground(player.x,player.z))<.04)
})
