// Own process: installs globalThis.document via installHeadlessDom(), which switches src/season.ts to winter.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {world,player} from './passageGeometry.mjs'
import {installHeadlessDom} from './headlessDom.mjs'
import {importSource} from './mount.mjs'

installHeadlessDom()
const {Pastimes,Player,decode,onCourt,arenaDisplay}=await importSource(`
  export {Pastimes} from './src/pastimes/index.ts'
  export {Player} from './src/motion.ts'
  export {decode} from './src/cityWire.ts'
  export {onCourt} from './src/pastimes/courts.ts'
  export {arenaDisplay} from './src/arenaPlan.ts'`)

test('two arena visitors alternate kicks, see each goal once and leave a clear scoreboard',t=>{
  let now=10000
  t.mock.method(performance,'now',()=>now)
  const clients=[0,1].map(i=>{
    const w=Object.create(world),p=new Player(w),toasts:string[]=[],updates:number[][]=[]
    p.x=-979;p.z=-1038;p.y=w.ground(p.x,p.z)
    const games=new Pastimes({player:p,gesture:{},sky:{hour:14},toast:(text:string)=>toasts.push(text)},{
      still:{world:w,obstacle:player.obstacle},foot:{people:[]},cars:()=>undefined,
      traffic:()=>false,compile:async()=>{},fireworks:()=>undefined,
      // The second visitor wears a festive hat. A live ball takes precedence.
      party:{fields:()=>i?{seat:2299,sip:0,cheer:1}:undefined}
    })
    arenaDisplay.set(w,(a:number,b:number)=>updates.push([a,b]))
    games.frame(.02,now,{})
    return {p,games,ball:games.balls.get('arena'),toasts,updates,name:'Гість '+(i+1)}
  })
  for(const i of [0,1,0]){
    const {p,ball:b,games}=clients[i],g=b.court.goals[i]
    const [x,z]=onCourt(b.court,g.u-g.dir*11,0),[a,c]=onCourt(b.court,g.u,0)
    p.x=b.x=x;p.z=b.z=z;p.y=world.ground(x,z);b.y=p.y+b.r;p.yaw=Math.atan2(a-x,z-c);p.pitch=p.view=0
    assert.equal(games.look(p)?.label,'Ударити м’яч')
    assert.ok(games.begin('E',now-360))
    assert.ok(games.finish('E',now))
    for(let j=0;j<360;j++){
      now+=20
      for(const {games} of clients)games.frame(.02,now,{})
      if(j%5)continue
      const messages=clients.map(({games,p})=>decode(JSON.stringify({
        type:'pose',x:p.x,z:p.z,y:p.y,yaw:p.yaw,jump:false,seq:now,model:-1,...games.fields(now)
      })))
      for(const [from,m] of messages.entries())clients[1-from].games.receive(clients[from].name,m)
    }
    for(const {p,ball,games} of clients){
      assert.ok(Math.hypot(ball.x+981,ball.z+1068)<.12)
      p.x=-981;p.z=-1068;p.y=74
      assert.equal(games.look(p)?.label,'Ударити м’яч')
    }
  }
  for(const {p,games,toasts,updates} of clients){
    assert.deepEqual(toasts.map(text=>text.match(/\d+–\d+/)?.[0]),['1–0','1–1','2–1'])
    assert.deepEqual(updates,[[1,0],[1,1],[2,1]])
    p.x=0;p.z=0
    games.frame(.02,now,{})
    assert.deepEqual(updates.at(-1),[0,0])
  }
})
