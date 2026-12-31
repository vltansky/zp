// Simulated players against a local relay:
//   npx wrangler@4.59.2 dev --local --config relay/wrangler.toml --port 8787
//   node qa/cityLoad.mjs [seconds] [players] [crowd]
// Players of the crowd fill the spawn (worst case for fan-out), the rest are spread
// 1 km apart. One player per crowd hosts traffic. Checks admission, the seat cap,
// per-tick batching, interest filtering and pose latency.
import assert from 'node:assert/strict'
import {revision} from '../src/cityWire.ts'
import {posePeriod} from '../src/sendBudget.ts'

// The seat cap itself is checked when `players` matches it.
const cap=300,seconds=Number(process.argv[2]??15),seats=Number(process.argv[3]??cap),crowd=Number(process.argv[4]??Math.round(seats/3))
const url='ws://127.0.0.1:'+(process.env.RELAY_PORT??8787)+'/?stream=1&v='+revision
const sent=new Map()
const lag=[]
let bytes=0,frames=0

function open(i){
  // Distinct addresses keep the per-IP join limit out of the way.
  const ws=new WebSocket(url,{headers:{Origin:'http://localhost:5193','CF-Connecting-IP':`10.1.${i>>8}.${i&255}`}})
  const bot={i,ws,name:'',batches:0,seen:new Set(),npc:0,closed:0,far:i>=crowd}
  bot.ready=new Promise((resolve,reject)=>{
    ws.onmessage=e=>{
      bytes+=e.data.length;frames++
      if(e.data==='pong')return
      const event=JSON.parse(e.data)
      if(event.type==='welcome'){assert.equal(event.stream,true);bot.name=event.name;bot.city=event.city;resolve(bot)}
      else if(event.type==='poses'){
        bot.batches++
        const now=performance.now()
        for(const p of event.list){
          bot.seen.add(p.name)
          // Only crowd-to-crowd pairs ride the per-tick path. Far poses wait for the 2 s refresh.
          const at=sent.get(p.name+'#'+p.seq)
          if(at!==undefined&&!bot.far&&crowdNames.has(p.name))lag.push(now-at)
        }
      }else if(event.type==='npc')bot.npc++
    }
    ws.onclose=e=>{bot.closed=e.code;reject(Error('closed '+e.code))}
  })
  return bot
}

const bots=[]
for(let i=0;i<seats;i++){bots.push(open(i));if(i%10===9)await new Promise(r=>setTimeout(r,50))}
await Promise.all(bots.map(b=>b.ready))
const crowdNames=new Set(bots.filter(b=>!b.far).map(b=>b.name))
if(seats===cap){
  const extra=open(seats)
  await extra.ready
  assert.equal(extra.city,2,'one player too many shares the full city')
  extra.ws.close()
}

const row=(n,w)=>Array.from({length:n},()=>Array.from({length:w},(_,k)=>k*1.5))
const npc=seq=>JSON.stringify({type:'npc',seq,time:seq/5,cars:row(64,13),people:row(32,16)})
const start=performance.now()
let seq=0,inbound=0
const place=b=>b.far?{x:(b.i-crowd)*1000+1000,z:5000}:{x:(b.i%10)*4,z:Math.floor(b.i/10)*6}
const poses=setInterval(()=>{
  seq++
  for(const b of bots){
    // The game halves its rate among more than 40 players, see posePeriod.
    if(!b.far&&posePeriod(50,seats,true,crowd-1)>50&&(seq+b.i)%2)continue
    inbound++
    const {x,z}=place(b)
    sent.set(b.name+'#'+seq,performance.now())
    b.ws.send(JSON.stringify({type:'pose',seq,x:x+seq*.5,y:1,z,yaw:.5,model:0,jump:seq<3}))
  }
},50)
const hosts=setInterval(()=>{bots[0].ws.send(npc(seq))},200)
const pings=setInterval(()=>{for(const b of bots)b.ws.send('ping')},5000)
await new Promise(r=>setTimeout(r,seconds*1000))
clearInterval(poses);clearInterval(hosts);clearInterval(pings)
const elapsed=(performance.now()-start)/1000
for(const b of bots)b.ws.close()

lag.sort((a,b)=>a-b)
const q=p=>lag[Math.floor(lag.length*p)]?.toFixed(0)
const dense=bots.slice(1,crowd),spread=bots.slice(crowd)
const avg=(list,f)=>list.reduce((s,b)=>s+f(b),0)/list.length
const report={
  seconds:+elapsed.toFixed(1),
  inbound:Math.round(inbound/elapsed+5)+'/s',
  outboundFrames:Math.round(frames/elapsed)+'/s',
  outboundKB:Math.round(bytes/elapsed/1024)+' KB/s',
  crowdBatches:avg(dense,b=>b.batches/elapsed).toFixed(1)+'/s',
  crowdSees:avg(dense,b=>b.seen.size).toFixed(0),
  farBatches:avg(spread,b=>b.batches/elapsed).toFixed(2)+'/s',
  farSees:avg(spread,b=>b.seen.size).toFixed(0),
  npcPerCrowdBot:avg(dense,b=>b.npc/elapsed).toFixed(1)+'/s',
  npcPerFarBot:avg(spread,b=>b.npc).toFixed(0),
  latencyMs:{p50:q(.5),p95:q(.95),p99:q(.99),max:lag.at(-1)?.toFixed(0)},
  dropped:bots.filter(b=>b.closed&&b.closed!==1005&&b.closed!==4004).length,
}
console.log(JSON.stringify(report,null,1))
assert.equal(report.dropped,0)
// The crowd sees itself every tick; far players appear only through the 2 s refresh.
assert.ok(avg(dense,b=>b.batches/elapsed)>14,'crowd batches')
assert.ok(avg(dense,b=>b.seen.size)>=crowd-1)
if(spread.length)assert.ok(avg(spread,b=>b.batches/elapsed)<1.5,'far players got near-rate batches')
if(spread.length)assert.ok(avg(spread,b=>b.npc)===0,'traffic snapshots leaked past the host area')
assert.ok(Number(q(.95))<250,'p95 latency')
console.log(`${seats} players passed: seat cap, batching, interest, traffic reach, latency`)
