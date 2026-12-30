import assert from 'node:assert/strict'
import {test} from 'node:test'
import {advance,clearFootway,publicPath,sample,type Step} from '../src/footPaths.ts'
import {distance,isDrive,isRail,nearest,type Edge,type World} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld

test('mapped T junctions only turn from the path end onto one clear strip within a centimetre',()=>{
  const edges=new Set([...world.cells.values()].flatMap(c=>c.edges))
  const turns:Step[]=[]
  for(const e of edges){
    if(!publicPath(e.r)||e.r.id<=0)continue
    for(const sign of [-1,1]){
      const p=sign===1?e.b:e.a,tip={edge:e,sign,at:sign===1?e.len:0}
      const next=advance(world,tip,.001)
      if(!next||edges.has(next.edge))continue
      turns.push(tip)
      assert.equal(p,sign===1?e.r.p.at(-1):e.r.p[0])
      const near=world.near(...p).edges
      const candidates=near.filter(o=>o!==e&&distance(p,nearest(...p,o.a,o.b))<.25)
      assert.equal(candidates.length,1)
      const [target]=candidates
      assert.ok(publicPath(target.r)&&target.r===next.edge.r&&target.r.id!==e.r.id)
      assert.ok(distance(p,nearest(...p,target.a,target.b))<=.01)
      assert.ok(!near.some(o=>(o.r.bridge||isDrive(o.r)||isRail(o.r))&&distance(p,nearest(...p,o.a,o.b))<o.r.w/2+8))
      assert.ok(distance(p,sample(next))<.001001)
      const back=advance(world,{...next,sign:-next.sign},.501)!
      assert.ok(back.edge===e&&distance(sample(back),sample({...tip,at:tip.at-sign*.5}))<1e-6)
      for(let k=1;k<=50;k++){
        const q=sample(advance(world,tip,k*.1)!)
        assert.ok(distance(q,nearest(...q,target.a,target.b))<=.010001&&clearFootway(world,...q))
      }
    }
  }
  assert.ok(turns.length>=440,'recovered '+turns.length)
  assert.ok(turns.some(t=>t.edge.r.id===803669922),'circus')
  // Existing footpaths include circuits. A new turn must not close a loop.
  for(const tip of turns){
    const seen=[new Map<Edge,number>(),new Map<Edge,number>()]
    let links=0
    let step:Step|undefined=tip
    for(let i=0;step&&i<400;i++){
      const {edge,sign}=step,visits=seen[sign===1?1:0]
      if(visits.has(edge)){
        assert.equal(visits.get(edge),links,'loop from '+tip.edge.r.id)
        break
      }
      visits.set(edge,links)
      if(!edges.has(edge))links++
      step=advance(world,{edge,sign,at:sign===1?edge.len:0},.001)
    }
  }
})

test('near misses, crossing arms, fences, grade steps and ambiguous targets stay disconnected',()=>{
  function turn(gap:number,obstacle=''){
    const edge=(id:number,a:Edge['a'],b:Edge['b']):Edge=>{
      const len=distance(a,b)
      return {a,b,start:0,len,total:len,r:{id,type:'footway',w:1.8,p:[a,b]}}
    }
    const approach=edge(1,[0,-12],[0,0]),target=edge(2,[-12,gap],[12,gap])
    const edges=[approach,target]
    if(obstacle==='ambiguity')edges.push(edge(3,[-9,0],[9,0]))
    if(obstacle==='crossing')target.r.footway='crossing'
    if(obstacle==='bridge')target.r.bridge=true
    const map={near:()=>({edges}),wet:()=>false,wall:()=>obstacle==='fence',
      ground:(x:number)=>obstacle==='step'&&x>1?.3:0} as unknown as World
    return advance(map,{edge:approach,sign:1,at:12},.1)
  }
  assert.ok(turn(.009))
  assert.equal(turn(.011),undefined)
  for(const hazard of ['ambiguity','crossing','bridge','fence','step'])assert.equal(turn(.009,hazard),undefined,hazard)
})
