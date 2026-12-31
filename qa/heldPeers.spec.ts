import assert from 'node:assert/strict'
import {test} from 'node:test'
import {catchUp,coast,heir,heldUntil,holdTime,type Waiting} from '../src/heldPeers.ts'
import type {Rider} from '../src/sharedRide.ts'

const pose=(x:number,z:number,more:Partial<Rider>={}):Rider=>({type:'pose',x,y:0,z,yaw:0,model:1,seq:1,jump:false,...more})
const wait=(name:string,x:number,old:boolean,more:Partial<Rider>={},speed=0):[string,Waiting]=>
  ['~'+name,{name,pose:pose(x,0,more),x,z:0,speed,since:0,old}]
const moving={at:1000,gap:.05,vx:0,vy:0,vz:-20,spin:0}

test('a held car eases to a stop',()=>{
  const at=coast({x:0,y:0,z:0,yaw:0},moving,1000)
  let last=0,step=Infinity
  for(let t=1016;t<4000;t+=16){
    const {z}=at(t),moved=last-z
    assert.ok(moved>=0&&moved<=step+1e-9,'speed only falls')
    step=moved;last=z
  }
  assert.ok(last<-9&&last>-10.01)
  assert.ok(at(4000).pace<.01)
})
test('a silent player does not start moving again',()=>{
  assert.equal(coast({x:5,y:0,z:0,yaw:0},{...moving,at:0},1000)(3000).z,0)
})
test('a held car does not roll into a wall',()=>{
  const wall=(_x:number,z:number)=>z<-3
  const at=coast({x:0,y:0,z:0,yaw:0},moving,1000,wall)
  for(let t=1016;t<3000;t+=16)assert.ok(at(t).z>=-3)
  assert.equal(at(3000).pace,0)
})
test('the same room matches by name only',()=>{
  const list=[wait('Гість 1',0,false),wait('Гість 2',50,false)]
  assert.equal(heir(list,'Гість 2',pose(0,0),500),'~Гість 2')
  assert.equal(heir(list,'Гість 3',pose(0,0),500),undefined)
})
test('a new room never matches by guest name',()=>{
  const list=[wait('Гість 1',0,true),wait('Гість 2',40,true)]
  assert.equal(heir(list,'Гість 1',pose(41,0),500),'~Гість 2')
  assert.equal(heir(list,'Гість 1',pose(500,0),500),undefined)
})
test('a new room matches the same vehicle within reach',()=>{
  const list=[wait('a',0,true,{},10)]
  assert.equal(heir(list,'b',pose(20,0),1000),'~a')
  assert.equal(heir(list,'b',pose(30,0),1000),undefined)
  assert.equal(heir(list,'b',pose(0,0,{model:2}),1000),undefined)
  assert.equal(heir(list,'b',pose(0,0,{ride:{code:1,place:1}}),1000),undefined)
})
test('a car of another colour is somebody else',()=>{
  const list=[wait('a',0,true,{coat:8}),wait('b',3,true)]
  assert.equal(heir(list,'x',pose(0,0),500),'~b')
  assert.equal(heir(list,'x',pose(3,0,{coat:8}),500),'~a')
  assert.equal(heir(list,'x',pose(0,0,{coat:2}),500),undefined)
})
test('nicks decide in a new room',()=>{
  const list=[wait('a',0,true,{nick:'Оля'}),wait('b',1,true),wait('c',90,true,{nick:'Ян'})]
  assert.equal(heir(list,'x',pose(0,0),500),'~b')
  assert.equal(heir(list,'x',pose(0,0,{nick:'Ян',model:3}),500),'~c')
  assert.equal(heir(list,'x',pose(0,0,{nick:'Ія'}),500),undefined)
})
test('held players leave one by one, never before the limit',()=>{
  assert.equal(heldUntil(0,500,0),holdTime)
  assert.ok(heldUntil(0,2500,0)>holdTime)
  assert.ok(heldUntil(0,500,1)>heldUntil(0,500,.5))
})
test('catching up is bounded',()=>{
  assert.ok(catchUp(1,20,0,.016)*20<1.1)
  assert.equal(catchUp(.2,.1,0,.016),.2)
})
