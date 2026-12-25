import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Matrix4,Vector3} from 'three'
import {byFigure,coinPile,leaveCoin,ledge} from '../src/coins.ts'
import {figure} from '../src/riverGranite.ts'

const store=new Map<string,string>([['zp-coins','2']])
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}})

test('coins left by the stone figure stay on its ledge and survive a reload',()=>{
  const pile=coinPile(40)
  assert.equal(pile.count,2)
  assert.equal(leaveCoin(),3)
  assert.equal(store.get('zp-coins'),'3')
  assert.ok(pile.visible&&pile.count===3)
  for(let i=0;i<100;i++)leaveCoin()
  assert.equal(pile.count,60)
  const m=new Matrix4(),p=new Vector3()
  for(let i=0;i<pile.count;i++){
    pile.getMatrixAt(i,m);p.setFromMatrixPosition(m)
    assert.ok(Math.abs(p.x-figure[0])<ledge.width/2&&Math.abs(p.z-figure[1]-ledge.z)<ledge.depth/2&&p.y>40+ledge.top,'coin '+i)
  }
})

test('a coin is offered only on foot beside the figure',()=>{
  const here={x:figure[0],z:figure[1]+2.5}
  assert.ok(byFigure({...here,drive:false}))
  assert.ok(!byFigure({...here,drive:true}))
  assert.ok(!byFigure({...here,z:here.z+6,drive:false}))
})
