import assert from 'node:assert/strict'
import {test} from 'node:test'
import {City} from '../relay/city.js'
import {decode,revision} from '../src/cityWire.ts'
import {ranking,readScore,type Score} from '../src/playerScore.ts'
import {playedTime,scoreOf} from '../src/scoreboard.ts'

type Wire={type:string,name:string,scores?:true,list?:[string,Score][],roster:{name:string,score?:Score}[]}
class Socket{
  got:Wire[]=[];closed=false
  listeners=new Map<string,(e:unknown)=>void>()
  accept(){}
  send(raw:string){this.got.push(JSON.parse(raw))}
  close(){this.closed=true}
  addEventListener(type:string,run:(e:unknown)=>void){this.listeners.set(type,run)}
  say(event:object){this.listeners.get('message')!({data:JSON.stringify(event)})}
  of(type:string){return this.got.filter(e=>e.type===type)}
}
function join(room:City){
  const real=globalThis.Response,socket=new Socket()
  Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=socket},Response:class{}})
  try{room.fetch({url:`https://relay/?v=${revision}`,headers:{get:()=>'1.1.1.1'}} as unknown as Request)}
  finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  return socket
}

test('a score adds saved results and the trip under way',()=>{
  const best={'taxi-1':{stars:3,pay:10,plays:1},'taxi-2':{stars:1,pay:5,plays:1}}
  assert.deepEqual(scoreOf({
    'zp-stats':JSON.stringify([['a',100,900,[],1],['b',50,100,[],2]]),
    'zp-games':JSON.stringify({v:1,best}),'zp-racing':JSON.stringify({v:1,best:{'race-2':best['taxi-1']}}),
    'zp-album':JSON.stringify(['dam','oak']),
  },{seconds:9.7,metres:5.5}),[159,1005,7,2])
  assert.deepEqual(scoreOf({}),[0,0,0,0])
  assert.deepEqual([59,3599,3600,4000,90000].map(playedTime),['0 хв','59 хв','1 год','1 год 6 хв','25 год'])
})

test('only whole numbers in range are a score',()=>{
  assert.deepEqual(readScore([60,900,3,2]),[60,900,3,2])
  for(const bad of [undefined,'1',[1,2,3],[1,2,3,4,5],[-1,0,0,0],[1.5,0,0,0],[1e9,0,0,0],[1,0,'3',0],[10,99999,0,0]])
    assert.equal(readScore(bad),undefined,JSON.stringify(bad))
  assert.equal(decode(JSON.stringify({type:'score',score:[1,0,-1,0]})),null)
  assert.deepEqual(ranking(['a','b','c','d'],new Map<string,Score>([['b',[5,0,0,0]],['d',[9,0,0,0]]])),['d','b','a','c'])
})

test('the relay sends changed scores together and gives them to a later guest',t=>{
  const room=new City(null,{CHAT:'on'})
  const a=join(room),b=join(room)
  t.after(()=>{for(const s of [...room.peers.keys()])room.drop(s,'left')})
  assert.equal(a.of('welcome')[0].scores,true)
  a.say({type:'score',score:[60,900,3,2]})
  b.say({type:'score',score:[30,0,0,0]})
  b.say({type:'score',score:[90,0,0,0]})
  assert.equal(b.of('scores').length,0,'nothing goes out before the batch')
  room.tally()
  room.tally()
  const [one,two]=[a,b].map(s=>s.of('welcome')[0].name)
  assert.deepEqual(a.of('scores').map(e=>e.list),[[[one,[60,900,3,2]],[two,[90,0,0,0]]]])
  assert.deepEqual(join(room).of('welcome')[0].roster.map(p=>p.score),[[60,900,3,2],[90,0,0,0]])
})

test('public cosmetics preserve leading zeroes, reject free text and respect time gates',()=>{
  const value=[3600,42,0,0,{title:'time-mint',plate:'0123',district:'kosmos'}]
  assert.deepEqual(readScore(value),value)
  for(const bad of [null,{},'hello',{title:'admin'},{plate:'123'},{district:'here'},{title:'time-gold'},{plate:'0123',name:'x'}]){
    assert.equal(readScore([3600,0,0,0,bad]),undefined)
  }
  assert.equal(readScore([3599,0,0,0,{plate:'1234'}]),undefined)
})
