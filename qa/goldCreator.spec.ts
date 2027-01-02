import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker,{GoldGames} from '../relay/creator.js'
import {Gold,valid,type Layout} from '../src/games/creator/gold.ts'
const design:Layout={points:{cops:[0,0],robbers:[200,0],gold:[100,0]},speed:10,seconds:60}
test('either side takes the gold, one transfer per impact, only home scores',()=>{
  const r=new Gold(design)
  r.step(1,[100,0],[200,0]);assert.equal(r.holder,'cops')
  r.step(1,[100,0],[102,0]);r.step(1,[101,0],[102,0])
  assert.equal(r.holder,'robbers')
  r.step(1,[40,0],[0,0]);assert.equal(r.winner,undefined)
  r.step(1,[40,0],[200,0]);assert.equal(r.winner,'robbers')
  const t=new Gold(design);t.step(60,[0,0],[200,0]);assert.equal(t.winner,'draw')
  assert.ok(!valid({...design,points:{...design.points,gold:[5,0]}},[-500,-500,500,500]))
})
test('untrusted origins cannot access games',async()=>{
  const req=new Request('https://example.org/games',{method:'POST'})
  assert.equal((await worker.fetch(req,{ORIGINS:'https://example.org'})).status,403)
})
test('publication without tests, replay verification, deduped votes and admin promotion',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close())
  const games=new GoldGames({storage:{sql:{exec:(s:string,...args:any[])=>({toArray:()=>s.startsWith('CREATE')?db.exec(s):db.prepare(s).all(...args)})},transactionSync:(f:()=>unknown)=>f()}})
  const call=(player:string,op:string,data={})=>games.handle({player,op,...data})
  function win(player:string,side:string,id?:string){
    const {key}=call(player,'start',{design,side,id})
    const trace=Array.from({length:19},(_,i)=>{
      const x=100-Math.abs(i-9)*10
      return side==='cops'?[200,x,0,200,0]:[200,0,0,200-x,0]
    })
    assert.throws(()=>call(player,'finish',{key,trace:[]}))
    assert.throws(()=>call('other','finish',{key,trace}))
    db.exec('UPDATE runs SET started=started-5000')
    assert.equal(call(player,'finish',{key,trace}).winner,side)
    assert.throws(()=>call(player,'finish',{key,trace}))
  }
  assert.throws(()=>call('maker','publish',{design:{...design,points:{}}}))
  const {id}=call('maker','publish',{design}).game
  assert.equal(call('other','publish',{design}).existing,true)
  assert.equal(call('other','publish',{design}).game.id,id)
  assert.equal(call('other','list').games.length,1)
  assert.throws(()=>call('stranger','vote',{id,vote:1}))
  for(const player of ['maker','a','b','b','c']){
    assert.throws(()=>call('owner','official',{id,on:true,admin:true}))
    win(player,'cops',id)
    if(player!=='maker')call(player,'vote',{id,vote:1})
  }
  assert.throws(()=>call('maker','vote',{id,vote:1}))
  assert.throws(()=>call('maker','official',{id,on:true}))
  const game=call('a','vote',{id,vote:-1}).game
  assert.deepEqual([game.players,game.likes,game.runs],[3,2,4])
  assert.equal(call('owner','official',{id,on:true,admin:true}).game.official,true)
  assert.throws(()=>call('maker','hide',{id}))
  call('owner','hide',{id,admin:true})
  assert.deepEqual(call('maker','list').games,[])
})
