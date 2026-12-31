import {test} from 'node:test'
import {deepEqual,equal} from 'node:assert/strict'
import {mergeStats,statsSummary,journey} from '../src/playerStats.ts'

function drive(id:string,car:string,seconds:number,previous?:string){
  const trip=journey()
  for(let t=0;t<=seconds;t++)trip.sample(t,{x:t*5,z:0,cut:0,car})
  return trip.append(previous,id)
}

test('stats combine devices, repeat imports once, and accumulate across sessions',()=>{
  const guest=drive('guest','A',8)
  const member=drive('member','B',10)
  const device=drive('phone','A',6)
  const merged=mergeStats(guest,mergeStats(member,device))
  deepEqual(statsSummary(merged),{metres:120,seconds:24,car:'A'})
  equal(mergeStats(merged,guest),merged)
  equal(mergeStats(guest,mergeStats(device,member)),merged)
  const more=drive('member','B',9,member)
  deepEqual(statsSummary(mergeStats(more,merged)),{metres:165,seconds:33,car:'B'})
})

test('walking and driving count, cuts, jumps, pauses, hidden time and idle frames do not inflate stats',()=>{
  const trip=journey()
  const point=(x:number,cut=0,car='')=>({x,z:0,cut,car})
  trip.sample(0,point(0))
  trip.sample(1,point(5))
  trip.sample(2,point(15,1))
  trip.sample(3,point(500,1))
  trip.sample(4,undefined)
  trip.sample(5,point(510,1,'A'))
  trip.sample(6,point(520,1,'A'))
  trip.sample(70,point(530,1,'B'))
  for(let i=71;i<=130;i++)trip.sample(i,point(530,1,'B'))
  deepEqual(statsSummary(trip.append(undefined,'device')),{metres:15,seconds:2,car:'A'})
})

test('a stationary arrival earns nothing and malformed saves do not break valid progress',()=>{
  const trip=journey()
  for(let i=0;i<=40;i++)trip.sample(i,{x:1,z:2,cut:0,car:'A'})
  equal(trip.seconds,0)
  const saved=drive('member','B',10)
  equal(mergeStats('{',saved),saved)
  deepEqual(statsSummary('[null,["key",-1,-1,[]]]'),{metres:0,seconds:0,car:''})
})

test('cloud history keeps the sixteen most recently updated sources, independent of import order',()=>{
  const rows=Array.from({length:20},(_,n)=>['device-'+n,10,5,[['Car',10]],n])
  const a=JSON.stringify(rows.slice(0,10)),b=JSON.stringify(rows.slice(10))
  const merged=mergeStats(a,b)
  equal(merged,mergeStats(b,a))
  equal(merged,mergeStats(merged,a))
  deepEqual(statsSummary(merged),{metres:80,seconds:160,car:'Car'})
  equal(JSON.parse(merged).at(-1)[0],'device-4')
})
