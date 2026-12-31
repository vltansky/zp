import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bold,calm,linesOf,weave,type Neighbour} from '../src/boldVans.ts'
import {Traffic,type Motorist} from '../src/traffic.ts'
import {packedWorld} from './packedWorld.ts'

const lines=linesOf({w:10.05,lanes:3,oneway:true})!
const van={own:lines[2],speed:15,long:3,wide:.95,limit:13.4}
const car=(along:number,side:number,speed:number,player=false):Neighbour=>({along,side,speed,long:2.2,wide:1,player})

test('only wide roads have lines to choose from',()=>{
  assert.equal(lines.length,3)
  assert.equal(linesOf({w:6.7,lanes:2,oneway:true})!.length,2)
  assert.deepEqual(linesOf({w:13.4,lanes:4})!.map(l=>l>0),[true,true])
  assert.equal(linesOf({w:5.8}),undefined)
})

test('a minibus goes round a slow car, but not into an occupied line',()=>{
  const slow=car(14,lines[2],5)
  let w=calm()
  weave(w,van,[slow],lines,false,10)
  assert.equal(w.way,lines[1])
  // Half way across it keeps to the new line.
  weave(w,{...van,own:lines[2]-.8},[slow],lines,false,10.3)
  assert.equal(w.way,lines[1])
  w=calm()
  weave(w,van,[slow,car(0,lines[1],15)],lines,false,10)
  assert.equal(w.way,lines[2])
})

test('a minibus cuts in front of the player when it fits, once in a while',()=>{
  const w=calm()
  weave(w,van,[car(-8,lines[1],13,true)],lines,false,10)
  assert.equal(w.way,lines[1])
  assert.ok(w.honk>10)
  // Too close, or the player comes much faster: no.
  for(const p of [car(-5.6,lines[1],13,true),car(-9,lines[1],30,true)]){
    const again=calm()
    weave(again,van,[p],lines,false,10)
    assert.equal(again.way,lines[2])
  }
  // Just cut in: leaves this player alone for a moment.
  const rested={...calm(),spare:12}
  weave(rested,van,[car(-8,lines[1],13,true)],lines,false,10)
  assert.equal(rested.way,lines[2])
})

test('before a stop it dives for the kerb from any line',()=>{
  const w=calm(lines[0])
  weave(w,{...van,own:lines[0]},[],lines,true,10)
  assert.equal(w.way,lines[1])
  weave(w,{...van,own:lines[1]},[],lines,true,11)
  assert.equal(w.way,undefined)
})

test('minibuses on Sobornyi keep cutting up a player who drives, faster than the other cars',()=>{
  const world=packedWorld.world,named=(l:Motorist['lane'])=>/^(проспект )?Соборний( проспект)?$/.test(l.road.name??'')
  const signals=world.signals!,time=signals.time,dt=.05,top=13
  let cuts=0,row=0,stops=0
  const pace={van:[0,0],car:[0,0]}
  try{
    for(const dir of [1,-1]){
      signals.time=0
      const t=new Traffic(world)
      let lane=t.lanes.filter(l=>named(l)&&l.road.oneway&&l.u*dir>0&&l.a[0]>0&&l.a[0]<2400).sort((a,b)=>dir*(a.a[0]-b.a[0]))[0],at=0
      const p={x:lane.a[0],z:lane.a[1],yaw:Math.atan2(lane.u,-lane.v),drive:true,speed:0}
      t.reset(p)
      const beside=new Set<Motorist>(),calling=new Set<Motorist>()
      for(let i=0;i<20*100;i++){
        let room=99
        for(const c of t.cars){
          const dx=c.x-p.x,dz=c.z-p.z,along=dx*lane.u+dz*lane.v
          if(along>0&&Math.abs(dx*lane.v-dz*lane.u)<1.9)room=Math.min(room,along-(c.service?7.5:5.5))
        }
        p.speed+=Math.max(-8*dt,Math.min(4*dt,Math.min(top,Math.sqrt(Math.max(0,room)*10))-p.speed))
        at+=p.speed*dt
        while(at>lane.len){at-=lane.len;lane=lane.next.find(named)??lane.next[0]}
        p.x=lane.a[0]+lane.u*at;p.z=lane.a[1]+lane.v*at;p.yaw=Math.atan2(lane.u,-lane.v)
        t.frame(p,dt)
        for(const c of t.cars){
          const van=bold(c.service)
          if(c.speed>3&&named(c.lane)&&(van||!c.service)){const k=pace[van?'van':'car'];k[0]+=c.speed;k[1]++}
          if(!van)continue
          if(c.service!.atStop===undefined)calling.delete(c)
          else if(!calling.has(c)){calling.add(c);stops++;if(Math.abs(c.drift??0)>1)row++}
          const dx=c.x-p.x,dz=c.z-p.z,along=dx*lane.u+dz*lane.v,side=Math.abs(dx*lane.v-dz*lane.u)
          if(c.u*lane.u+c.v*lane.v<.7||along<4||along>22||side>=1.3){
            if(side>=1.3)beside.add(c)
          }else if(beside.delete(c)&&p.speed>3)cuts++
        }
      }
    }
  }finally{signals.time=time}
  const note=JSON.stringify({cuts,stops,row,pace})
  // 200 seconds of driving. Before 31 December 2026 there was not one.
  assert.ok(cuts>=8,note)
  assert.ok(pace.van[0]/pace.van[1]>pace.car[0]/pace.car[1]+.7,note)
  // Passengers get on at the kerb.
  assert.ok(row<=1&&stops>3,note)
})
