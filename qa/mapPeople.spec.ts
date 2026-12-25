import assert from 'node:assert/strict'
import test from 'node:test'
import {PeopleTracks,rim,together,type MapPerson} from '../src/mapPeople.ts'

const at=(x:number,z=0,yaw=0,name='Гість 1'):MapPerson=>({name,x,y:0,z,yaw,drive:true})

test('a far player crosses the two seconds between samples at an even pace',()=>{
  const tracks=new PeopleTracks()
  tracks.frame([at(0)],0)
  tracks.frame([at(30)],2000)
  tracks.frame([at(60)],4000)
  const seen=[4500,5000,5500,6000].map(now=>tracks.frame([at(60)],now)[0].x)
  assert.deepEqual(seen,[37.5,45,52.5,60])
})
test('a player who starts after standing still, or teleports, is not dragged slowly across the map',()=>{
  const tracks=new PeopleTracks()
  tracks.frame([at(0)],0)
  tracks.frame([at(5)],60000)
  assert.equal(tracks.frame([at(5)],60300)[0].x,5)
  assert.equal(tracks.frame([at(4000)],60400)[0].x,4000)
})
test('a turn through south takes the short way, and someone who left is forgotten',()=>{
  const tracks=new PeopleTracks()
  tracks.frame([at(0,0,3)],0)
  tracks.frame([at(0,0,-3)],1000)
  const yaw=tracks.frame([at(0,0,-3)],1500)[0].yaw
  assert.ok(Math.abs(yaw-Math.PI)<.01)
  assert.deepEqual(tracks.frame([],1600),[])
  assert.equal(tracks.frame([at(200)],1700)[0].x,200)
})
test('names that would overlap share a label',()=>{
  const groups=together([{x:0,y:0},{x:20,y:5},{x:200,y:0}],64,24)
  assert.deepEqual(groups.map(g=>g.length),[2,1])
})
test('a mark for someone outside the picture stays inside its frame',()=>{
  const box:[number,number,number,number]=[80,30,900,700]
  for(let a=0;a<Math.PI*2;a+=.1){
    const [x,y]=rim([Math.sin(a)*5000,-Math.cos(a)*5000],500,400,box)
    assert.ok(x>=79.9&&x<=900.1&&y>=29.9&&y<=700.1,`${x},${y}`)
  }
  assert.deepEqual(rim([0,0],500,400,box),[500,30])
})
