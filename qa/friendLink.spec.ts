import assert from 'node:assert/strict'
import {test} from 'node:test'
import {arrivals,findFriend,friendLink,readFriend} from '../src/friendLink.ts'

const base='https://example.com/zp/',room='ab12cd34-0000-4000-8000-000000000000'
const read=(url:string)=>readFriend(new URL(url).search)!

test('a link finds its sender by number in the same room, by nickname after a restart',()=>{
  const url=friendLink(base,{peer:'Гість 42',room,nick:'Оля К.'},3)!
  assert.equal(new URL(url).searchParams.get('city'),'3')
  const friend=read(url)
  assert.deepEqual(friend,{number:42,room:'ab12cd34',nick:'Оля К.'})
  const twin=[{peer:'Гість 7',nick:'оля к.'},{peer:'Гість 42'}]
  assert.equal(findFriend(friend,room,twin),'Гість 42')
  assert.equal(findFriend(friend,'ffff0000-1',twin),'Гість 7','a new room has new numbers')
  assert.equal(findFriend({number:42,room:'ab12cd34'},'ffff0000-1',twin),undefined,'never a stranger with the same number')
  assert.equal(findFriend(friend,room,[{peer:'Гість 1',nick:'Ігор'}]),undefined)
})
test('the lobby link carries a nickname only, and a link without a person is none',()=>{
  assert.deepEqual(read(friendLink(base,{nick:'Оля'})!),{nick:'Оля'})
  assert.equal(friendLink(base,{}),undefined)
  assert.equal(friendLink(base,{peer:'Гість 42'}),undefined,'a number needs its room')
  for(const bad of ['','?friend=','?friend=1','?friend=a.b','?friend=1.%3Cb%3E','?nick=Оля'])assert.equal(readFriend(bad),undefined,bad)
  assert.equal(readFriend('?friend=&nick=%3Cb%3Ehi')?.nick,'bhi')
})
test('only somebody new who turns up beside the sender soon after joining has come',()=>{
  const a=arrivals()
  assert.equal(a.step(0,[{peer:'x',far:1}]),undefined,'no link was sent')
  a.sent(0,['old'])
  assert.equal(a.step(500,[{peer:'old',far:5},{peer:'late',far:900},{peer:'new',far:900}]),undefined)
  assert.equal(a.step(9000,[{peer:'old',far:5},{peer:'new',far:10}]),'new')
  assert.equal(a.step(9500,[{peer:'new',far:10}]),undefined,'once')
  assert.equal(a.step(90_000,[{peer:'late',far:10}]),undefined,'drove by later')
  assert.equal(a.step(3_600_000,[{peer:'z',far:1}]),undefined,'the link is old')
})
