import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Traffic} from '../src/traffic.ts'
import {boardPlayer,followService,leaveService} from '../src/passenger.ts'
import {Player} from '../src/motion.ts'
import {busLine,through} from '../src/busNetwork.ts'
import {directions,termini} from '../src/busRoutes.ts'
import {opening} from '../src/boarding.ts'
import {stopSign} from '../src/stopSign.ts'
import {pidporozhniankaBus,pidporozhniankaTrips} from '../src/places/traffic/bus34.ts'
import {surveyWith} from './surveyWith.ts'

const {world}=surveyWith('details','signals')
const line=busLine(pidporozhniankaBus.id)

test('the 34 keeps its number in shared snapshots and ends each direction at its last stop',()=>{
  assert.equal(line.ref,'34')
  assert.deepEqual(directions.get(line.id),pidporozhniankaTrips)
  assert.deepEqual([...termini.get(line.id)!],[-34001,13153140542])
  const signs=[...world.cells.values()].flatMap(c=>c.details)
    .filter(d=>d.kind==='bus_stop'&&line.nodes.has(Number(d.id.slice(5)))).map(stopSign)
  assert.equal(signs.length,line.stops.length)
  for(const sign of signs){assert.ok(sign.name);assert.deepEqual(sign.buses,['34'])}
})

test('a passenger reaches the far end of the 34 in both directions',()=>{
  const fleet=new Traffic(world),buses=fleet.buses
  for(const [from,...calls] of pidporozhniankaTrips){
    const stop=buses.served.get(from)!
    const service=buses.dispatch(stop,stop.lines.indexOf(line),true)
    assert.equal(service.line,line)
    const car=fleet.departure(stop.lane,stop.at,service,1)!
    assert.ok(car,from+' has room at the kerb')
    car.exit=through(stop.lane,service)
    const p=new Player(world),along=opening(service.coach)
    p.x=car.x+car.u*along-car.v*2.3;p.z=car.z+car.v*along+car.u*2.3
    p.y=world.ground(p.x,p.z)
    fleet.cars=[car];p.obstacle=fleet.obstacle
    assert.ok(boardPlayer(p,car),from+' boards')
    const called:number[]=[]
    for(let i=0;i<60000&&called.at(-1)!==calls.at(-1);i++){
      fleet.cars=[car]
      fleet.frame(p,.04)
      followService(p)
      if(service.atStop!==undefined&&service.atStop!==from&&called.at(-1)!==service.atStop)called.push(service.atStop)
    }
    assert.deepEqual(called,calls,from+' after '+Math.round(car.metres)+' m')
    for(let i=0;i<60&&!leaveService(p);i++){fleet.cars=[car];fleet.frame(p,.04);followService(p)}
    assert.ok(!p.trip&&p.free(p.x,p.z),'steps out at '+calls.at(-1))
  }
})

test('a new 34 arrives for somebody who waits at either end',()=>{
  const buses=new Traffic(world).buses
  for(const [from] of pidporozhniankaTrips){
    const stop=buses.served.get(from)!
    const service=buses.dispatch(stop,stop.lines.indexOf(line),false)
    assert.ok([222,242,262].some(metres=>buses.upstream(stop,service,metres)),from+' has an approach')
  }
})
