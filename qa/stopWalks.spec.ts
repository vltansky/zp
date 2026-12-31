import assert from 'node:assert/strict'
import {test} from 'node:test'
import {advance,sample,footPaths,type FootEdge} from '../src/footPaths.ts'
import type {World} from '../src/geography.ts'
import {boardingPoint,exitPath,waitingPlaces,type BoardingPoint} from '../src/platformAccess.ts'
import {clearFootway} from '../src/stopWalks.ts'
import {packedWorld} from './packedWorld.ts'

test('passengers can take their first steps along the pavement after every stop exit',()=>{
  const {world}=packedWorld
  const stops=[...world.cells.values()].flatMap(c=>c.details).filter(s=>s.kind==='bus_stop')
  assert.equal(stops.filter(s=>s.id==='stop/-30758731').length,1)
  assert.equal(stops.length,world.city.items.filter(i=>i.type==='bus_stop').length)
  const free=(x:number,z:number)=>clearFootway(world,x,z)
  const blocked:string[]=[]
  let exits=0
  for(const s of stops){
    const paths=footPaths(world,s.p[0],18)
    for(const {step,seed} of waitingPlaces(world,boardingPoint(world,s),paths,[],free)){
      let join=step
      while(join.edge.access)join=join.edge.access
      exits++
      let y=world.ground(...sample(join))
      for(let i=1;i<=17;i++){
        const next=advance(world,join,.83*i/17)
        if(!next){blocked.push(s.id+' dead end '+seed);break}
        const p=sample(next),h=world.ground(...p)
        if(!free(...p)||Math.abs(h-y)>.18){blocked.push(s.id+' '+seed);break}
        y=h
      }
    }
  }
  assert.ok(exits>=881,'lost waiting positions: '+exits)
  assert.deepEqual(blocked,[])
})

test('a height step just past a long landing sends the passenger the other way',()=>{
  const world={ground:(x:number)=>x>.3?.4:0} as World
  const stop:BoardingPoint={detail:{kind:'bus_stop',id:'stop/1',p:[[2,2]]},id:1,angle:0,kerb:2}
  const path:FootEdge={a:[-6,5],b:[6,5],start:0,total:12,len:12,r:{id:1,type:'footway',w:2,p:[[-6,5],[6,5]]}}
  const exit=exitPath(world,stop,[path],[0,0],{u:1,v:0},()=>true,()=>true,1)
  const join=exit?.edge.access?.edge.access
  assert.equal(join?.edge,path)
  assert.equal(join?.sign,-1)
})
