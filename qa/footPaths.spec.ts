import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance,heading,publicPath,sample,type Step} from '../src/footPaths.ts'
import {distance,isDrive,isRail,nearest} from '../src/geography.ts'
import {clearFootway} from '../src/stopWalks.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld

function open(step:Step,metres:number){
  if(step.edge.len<metres)return false
  let y=world.ground(...sample(step))
  for(let i=1;i<=40;i++){
    const p=sample({...step,at:step.at+step.sign*metres*i/40}),h=world.ground(...p)
    if(!clearFootway(world,...p)||Math.abs(y-h)>.18)return false
    y=h
  }
  return true
}

test('a walker approaching a fork turns onto the clear path instead of walking into a lane',()=>{
  const edges=new Set([...world.cells.values()].flatMap(c=>c.edges))
  const missed:string[]=[]
  let forks=0
  for(const e of edges){
    if(!publicPath(e.r))continue
    for(const sign of [-1,1]){
      const p=sign===1?e.b:e.a,incoming={edge:e,sign,at:sign===1?e.len:0}
      // Reconstruct the original preference independently of advance().
      const options=[]
      for(const edge of world.near(...p).edges){
        if(edge===e||!publicPath(edge.r))continue
        const dir=distance(p,edge.a)===0?1:distance(p,edge.b)===0?-1:0
        if(!dir)continue
        const step={edge,sign:dir,at:dir===1?0:edge.len}
        const score=Math.cos(heading(step)-heading(incoming))+(edge.r===e.r?.3:0)
        if(score>-.5)options.push({score,step})
      }
      if(options.length<2)continue
      options.sort((a,b)=>b.score-a.score)
      const first=options[0].step
      const tip=sample({...first,at:first.at+first.sign*Math.min(first.edge.len,2.5)})
      const blocked=world.near(...tip).edges.some(o=>!o.r.bridge&&(isDrive(o.r)||isRail(o.r))&&
        distance(tip,nearest(...tip,o.a,o.b))<o.r.w/2+.58)
      const approach=blocked&&clearFootway(world,...p)&&open({...incoming,sign:-sign},Math.min(2.5,e.len))
      const alternative=approach?options.find(o=>open(o.step,4)):undefined
      if(alternative)forks++
      const expected=alternative?.step??first,next=advance(world,incoming,.001)
      if(next?.edge!==expected.edge||next.sign!==expected.sign)missed.push(e.r.id+' at '+p)
    }
  }
  assert.ok(forks>=43,'fewer mapped approaches than expected: '+forks)
  assert.deepEqual(missed,[])
})
