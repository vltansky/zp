import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Domino,all,cost,limit,pips} from '../src/pastimes/domino.ts'
import {PullUps} from '../src/pastimes/pullups.ts'
import {bar,Carpet,fromSpot,hasRug,toSpot,yardOffer,yardSpots} from '../src/pastimes/yard.ts'
import {packedWorld} from './packedWorld.ts'
import {yardGames} from '../src/yardGames.ts'

const seeded=(n:number)=>()=>(n=(n*16807)%2147483647)/2147483647
test('a hand of dominoes always ends, keeps all 28 tiles and joins equal ends',()=>{
  assert.equal(all.length,28);assert.equal(pips(all),168)
  let fish=0,wins=[0,0]
  for(let seed=1;seed<=400;seed++){
    const g=new Domino(seeded(seed))
    for(let guard=0;!g.over;guard++){
      assert.ok(guard<200,'endless hand '+seed)
      const m=g.think()
      if(m)assert.ok(g.play(m.tile,m.side))
      else assert.ok(g.draw(),'nobody may be stuck with tiles in the bazaar')
      assert.equal(g.hands[0].length+g.hands[1].length+g.bazaar.length+g.chain.length,28)
    }
    for(let i=1;i<g.chain.length;i++)assert.equal(g.chain[i-1][1],g.chain[i][0])
    if(g.over.fish)fish++
    if(g.over.winner!==undefined){
      wins[g.over.winner]++
      assert.equal(g.score[g.over.winner?0:1],cost(g.hands[g.over.winner?0:1]))
    }else assert.equal(cost(g.hands[0]),cost(g.hands[1]))
  }
  assert.ok(fish>5&&fish<200,'fish '+fish)
  assert.ok(Math.abs(wins[0]-wins[1])<80,wins.join())
  assert.equal(cost([[0,0]]),10);assert.ok(limit>30)
})
test('the first tile is the lowest double and nothing else fits',()=>{
  for(let seed=1;seed<60;seed++){
    const g=new Domino(seeded(seed)),first=g.opening!
    assert.deepEqual(g.moves().map(m=>m.tile),[first])
    const doubles=[...g.hands[0],...g.hands[1]].filter(([a,b])=>a===b&&a)
    if(doubles.length)assert.equal(first[0],Math.min(...doubles.map(t=>t[0])))
  }
})
test('a steady rhythm gives about a dozen pull-ups, a held key a single one',()=>{
  const run=(hold:(p:PullUps)=>boolean)=>{
    const p=new PullUps()
    for(let t=0;t<120&&!p.done;t+=1/60){p.pulling=hold(p);p.step(1/60)}
    return p.count
  }
  let up=true
  const steady=run(p=>{if(p.height>=.97)up=false;else if(p.height<=.05)up=true;return up})
  assert.ok(steady>=9&&steady<=15,'steady '+steady)
  assert.equal(run(()=>true),1)
  assert.equal(run(()=>false),0)
})
test('a carpet comes clean in a dozen or so blows',()=>{
  for(const [power,least,most] of [[1,6,9],[.35,11,15]]){
    const c=new Carpet()
    while(c.dust){c.hit(power);assert.ok(c.blows<40)}
    assert.ok(c.blows>=least&&c.blows<=most,power+': '+c.blows)
  }
})
test('every table, bar and frame of the city can be reached and used',()=>{
  const w=packedWorld.world,seen={domino:0,bars:0,rug:0},shut:string[]=[]
  let rugs=0
  for(const c of w.cells.values())for(const g of yardGames(w,c)){
    const spot=yardSpots(w,...g.p,1).find(s=>s.kind===g.kind)!
    seen[g.kind]++
    if(hasRug(spot))rugs++
    let ok=false
    for(const [u,v] of [[0,1.35],[0,-1.35],[(bar.left+bar.right)/2,.6],[(bar.left+bar.right)/2,-.6],[1.1,0],[-1.1,0]]){
      const [x,z]=fromSpot(spot,u,v),back=toSpot(spot,x,z)
      assert.ok(Math.hypot(back[0]-u,back[1]-v)<1e-6)
      if(w.wall(x,z,.3))continue
      ok||=yardOffer([spot],{x,z,yaw:Math.atan2(g.p[0]-x,z-g.p[1])})===spot
    }
    if(!ok)shut.push(spot.id)
  }
  assert.deepEqual(shut,[])
  assert.ok(seen.domino>40&&seen.bars>40&&seen.rug>70&&rugs>8,JSON.stringify({...seen,rugs}))
})
