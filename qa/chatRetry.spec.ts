import {test} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'

test('retry on the same connection confirms once without broadcasting twice or consuming another chat slot',()=>{
  const room=new City(null,{CHAT:'on'})
  function join(name:string){
    const events:string[]=[]
    const socket={send:(raw:string)=>events.push(JSON.parse(raw).type)}
    room.peers.set(socket,{name,id:0,frames:[],chats:[]})
    return {events,socket}
  }
  const a=join('a'),b=join('b')
  const send=(id:number,text='test')=>room.receive(a.socket,JSON.stringify({type:'chat',id,text}))
  send(1)
  send(1)
  send(1,'different')
  send(2)
  send(3)
  send(4)
  assert.deepEqual(a.events,['chat','chat','reject','chat','chat','reject'])
  assert.deepEqual(b.events,['chat','chat','chat'])
})

test('the relay rejects targeted messages without echoing them and accepts ordinary conversation',()=>{
  const room=new City(null,{CHAT:'on'})
  function join(name:string){
    const events:unknown[]=[]
    const socket={send:(raw:string)=>events.push(JSON.parse(raw))}
    room.peers.set(socket,{name,id:0,frames:[],chats:[]})
    return {events,socket}
  }
  const a=join('a'),b=join('b')
  const send=(id:number,text:string)=>room.receive(a.socket,JSON.stringify({type:'chat',id,text}))
  send(1,'СМЕРТЬ — УКРАЇНЦЯМ')
  send(1,'ХО\u200bХЛАМИ!')
  const clean='Українці, привіт! Люблю укроп. XoxolFan уже тут.'
  send(2,clean)

  const accepted={type:'chat',id:2,text:clean,name:'a'}
  const rejected={type:'reject',id:1,reason:'moderation'}
  assert.deepEqual(a.events,[rejected,rejected,accepted])
  assert.deepEqual(b.events,[accepted])
})
