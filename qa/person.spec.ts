import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {decode,type Pose} from '../src/cityWire.ts'
import {awayPlace,readRide} from '../src/sharedRide.ts'
import {bodies,cloths,codeOfPerson,hairs,kindOfBody,personCodes,personFields,personOf,readPerson,women,type Person} from '../src/person.ts'

const foot:Pose={type:'pose',seq:1,x:0,y:80,z:0,yaw:0,model:-1,jump:false}
// The running relay reads every pose again with this function and drops what it does not know.
const relayed=(p:Pose)=>readRide(decode(JSON.stringify(p)) as Pose)

test('a chosen person and their colours pass the running relay and move nobody',()=>{
  const people:Person[]=[{body:1,top:0,legs:0,hat:0,hair:0},{body:0,top:0,legs:0,hat:0,hair:1},{body:bodies,top:cloths.length,legs:cloths.length,hat:cloths.length,hair:hairs.length}]
  for(const person of people)for(const y of [80,79.99959,12.3456789,-3.0001,0,151.7,1999.1234])for(const yaw of [0,Math.PI,-Math.PI,1.23456789,-2.0000001]){
    const code=codeOfPerson(person),back=relayed({...foot,...personFields(y,yaw,code)})
    assert.equal(back.look,code,`${y} ${yaw}`)
    assert.deepEqual(personOf(back.look!),person)
    assert.ok(Math.abs(back.y-y)<.0011&&Math.abs(back.yaw-yaw)<.0002)
  }
})
test('a pose without a choice is sent as it is and is never taken for one',()=>{
  assert.deepEqual(personFields(80.123456,1.5,0),{y:80.123456,yaw:1.5})
  let seed=1
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<200000;i++)assert.equal(readRide({...foot,y:random()*100,yaw:random()*6-3}).look,undefined)
  assert.equal(readRide({...foot,y:80,yaw:0}).look,undefined)
})
test('seats, gestures and stepping away keep the chosen person',()=>{
  const code=codeOfPerson(personOf(personCodes-1))||codeOfPerson({body:3,top:2,legs:1,hat:4,hair:0})
  const back=relayed({...foot,...personFields(80,1,code),x:awayPlace(4),z:awayPlace(5),seat:7,sip:2,cheer:1})
  assert.equal(back.look,code);assert.equal(back.away,true);assert.equal(back.seat,7)
})
test('a number names one person in both seasons: each once, women first, six with the same face',()=>{
  const scan=(file:string)=>{
    const b=readFileSync(`assets/${file}.glb`),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())
    return g.materials as {name:string;extras:{sex:string}}[]
  }
  const summer=scan('people'),winter=scan('people-winter'),all=Array.from({length:bodies},(_,i)=>i+1)
  for(const [list,cold] of [[summer,false],[winter,true]] as const){
    assert.equal(list.length,bodies)
    assert.equal(new Set(all.map(n=>kindOfBody(n,cold))).size,bodies)
    for(const n of all)assert.equal(list[kindOfBody(n,cold)].extras.sex,n<=women?'female':'male')
  }
  // `jacket~head~hat`: the face is that of the second scan.
  const face=(name:string)=>(name.split('~')[1]??name).slice(0,7)
  assert.equal(all.filter(n=>face(summer[kindOfBody(n,false)].name)===face(winter[kindOfBody(n,true)].name)).length,6)
})
test('a saved choice survives an edit by hand and a newer game',()=>{
  assert.deepEqual(readPerson('{"body":2,"top":99,"legs":"1","hat":-1,"hair":1}'),{body:2,top:0,legs:0,hat:0,hair:1})
  for(const text of [null,'','[','null','7'])assert.equal(codeOfPerson(readPerson(text)),0)
})
