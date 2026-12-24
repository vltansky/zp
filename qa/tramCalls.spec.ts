import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Traffic} from '../src/traffic.ts'
import {Trams,type Tram} from '../src/trams.ts'
import {tramCalls} from '../src/places/traffic/tramCalls.ts'

const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
const trams=new Trams(world)
const [x,z]=tramCalls.find(c=>c.name==='ukraina')!.p
// On the Sobornyi carriageways, not behind the houses of the tram street.
const passing=()=>trams.trams.some(t=>t.speed>1&&Math.hypot(t.x-x,t.z-z)<18)

test('a tram passes Ukraina on every approach and enters out of sight',()=>{
  // Along Sobornyi and along the tram street, both ways.
  for(const [u,v] of [[-.773,-.634],[.773,.634],[-.62,.78],[.62,-.78]])for(const speed of [9,14,20,30])for(const pause of [0,12]){
    const at=(d:number)=>({x:x+u*d+4,z:z+v*d,drive:true,belowStreet:true})
    let d=900+speed*3,seen=0,wait=pause
    trams.reset(at(d))
    const known=new Set<Tram>(trams.trams)
    while(d>30){
      // Held at a red light 300 m short of the crossing.
      if(d<300&&wait>0)wait-=.05
      else d-=speed*.05
      const p=at(d)
      trams.frame(p,.05)
      for(const t of trams.trams){
        if(known.has(t))continue
        known.add(t)
        assert.ok(Math.hypot(t.x-p.x,t.z-p.z)>300,'a tram appeared next to the player')
      }
      if(d<150&&d>20&&passing())seen+=.05
    }
    assert.ok(seen>1,`no tram for ${speed} m/s from ${u},${v}, pause ${pause} s`)
  }
})

test('trams keep passing a player who stays at Ukraina',()=>{
  const p={x:x-14,z:z+30}
  trams.reset(p)
  let gap=0,longest=0,first=0
  for(let i=0;i<20*400;i++){
    trams.frame(p,.05)
    if(passing()){first||=i/20;gap=0}
    else longest=Math.max(longest,gap+=.05)
  }
  assert.ok(first>0&&first<25,`first tram after ${first.toFixed(0)} s`)
  assert.ok(longest<100,`${longest.toFixed(0)} s without a tram`)
})

test('minibuses and trolleybuses run all along Sobornyi',()=>{
  const traffic=new Traffic(world)
  for(const [px,pz] of [[2448,1407],[1406,556],[1540,700]]){
    const p={x:px,z:pz,yaw:0,drive:false,belowStreet:true}
    traffic.reset(p)
    let vans=0,trolleys=0,n=0
    for(let i=0;i<20*150;i++){
      traffic.frame(p,.05)
      if(i<20*60||i%20)continue
      n++
      for(const {service} of traffic.cars){
        if(service?.trolley||service?.trolleybus)trolleys++
        else if(service?.line.id)vans++
      }
    }
    assert.ok(vans/n>=3,`${(vans/n).toFixed(1)} minibuses and buses at ${px},${pz}`)
    assert.ok(trolleys/n>=3,`${(trolleys/n).toFixed(1)} trolleybuses at ${px},${pz}`)
  }
})
