import {test} from 'node:test'
import assert from 'node:assert/strict'
import {size,type Cell,type Edge,type World} from '../src/geography.ts'
import {banksOf,calm,poplarPlan,wake} from '../src/poplarPlan.ts'
import {burnTrail,returnTime} from '../src/poplarBurn.ts'
import {fluffSupply} from '../src/streetSpecies.ts'
import {ashes,ashWindow,ashOrigin,quietGrid,yardPages,yardPile} from '../src/yardFluff.ts'
import {terrainStep} from '../src/lawnField.ts'

test('a near street publishes repeatable deposits on the road side of both kerbs',()=>{
  function build(){
    const c={i:2,j:-2,details:[{kind:'fence',p:[[280,-148],[320,-148]]}]} as Cell
    assert.equal(poplarPlan(c,false),undefined)
    const plan=poplarPlan(c,true)!
    for(let i=0;i<30;i++){
      for(const side of [-1,1])plan.kerb(260+i*2.5,-200+side*4,2.5,0,260,-200)
      plan.bench(260+i*2.5,-210,0)
    }
    assert.equal(banksOf(c),undefined)
    plan.finish()
    assert.equal(poplarPlan(c,true),undefined)
    return banksOf(c)!
  }
  const banks=build()
  assert.deepEqual(banks,build())
  assert.ok(banks.some(b=>!b.road&&b.z===-210))
  assert.ok(banks.some(b=>!b.road&&b.z>-150))
  for(const side of [-1,1]){
    const row=banks.filter(b=>b.road&&(b.z+200)*side>0)
    assert.ok(row.length>5)
    assert.ok(row.every(b=>Math.abs(b.z+200)<4&&Math.abs(b.z+200)>3.7))
  }
})

test('only the wake of a passing car lifts seeds, with opposite rolls at each kerb',()=>{
  const b={x:0,z:0,dx:1,dz:0,width:.3,seed:0,road:true}
  const car={x:2,z:1,u:1,v:0,speed:9}
  assert.equal(wake(b,{...car,speed:0}),0)
  assert.equal(wake(b,{...car,x:-2}),0)
  assert.equal(wake(b,{...car,z:5}),0)
  assert.equal(wake(b,{...car,x:6}),0)
  assert.equal(wake(b,car),-wake(b,{...car,z:-1}))
  assert.ok(Math.abs(wake(b,car))>Math.abs(wake(b,{...car,speed:4})))
  assert.ok(wake(b,{...car,x:-2,speed:-8}))
})

test('traffic keeps main streets almost clear and leaves quiet streets as they were',()=>{
  assert.equal(calm({type:'residential'}),1)
  assert.ok(calm({type:'primary'})<calm({type:'tertiary'})&&calm({type:'tertiary'})<1)
  assert.equal(calm({type:'secondary_link'}),calm({type:'secondary'}))
  function piles(share?:number){
    const c={i:5,j:3,details:[]} as unknown as Cell,plan=poplarPlan(c,true)!
    for(let i=0;i<400;i++)plan.kerb(i*2.5,0,2.5,0,0,-4,share)
    plan.finish()
    return banksOf(c)!
  }
  const quiet=piles(),main=piles(calm({type:'primary'})),middle=piles(calm({type:'tertiary'}))
  assert.ok(main.length>0&&main.length<quiet.length*.2)
  assert.ok(middle.length>quiet.length*.35&&middle.length<quiet.length*.65)
  const places=new Set(quiet.map(b=>b.x))
  assert.ok(main.every(b=>places.has(b.x)))
})

test('fluff lies in the yards, thins beside a busy road and joins across cells',()=>{
  const edge={a:[-40,40],b:[size+40,40],r:{w:14,type:'primary'}} as unknown as Edge
  const w={at:()=>({edges:[edge]})} as unknown as World
  const n=size/terrainStep+1,left=quietGrid(w,0,0),right=quietGrid(w,1,0)
  const at=(g:Uint8Array,x:number,z:number)=>g[Math.round(z/terrainStep)*n+Math.round(x/terrainStep)]
  assert.ok(at(left,40,40)<40)
  assert.equal(at(left,40,100),Math.round(255*(.36+.64*fluffSupply(40,100))))
  for(let v=0;v<n;v++)assert.equal(left[v*n+n-1],right[v*n])
})

test('yard targets follow the turf, shelter and traffic masks and leave with the page',()=>{
  const c={} as Cell,w={cells:new Map([[0,c]])} as World
  const cover=new Uint8Array(((size+2)*2)**2).fill(240)
  const quiet=new Uint8Array((size/terrainStep+1)**2).fill(255)
  yardPages.set(c,{cover,quiet})
  const samples=()=>Array.from({length:100},(_,i)=>yardPile(w,5+i,20)).filter(Boolean).length
  assert.ok(samples()>0&&samples()<100)
  quiet.fill(25)
  assert.equal(samples(),0)
  quiet.fill(255);cover.fill(15)
  assert.equal(samples(),0)
  yardPages.delete(c)
  assert.equal(samples(),0)
})

test('a coach lifts a wider wake behind its rear axle',()=>{
  const b={x:0,z:0,dx:1,dz:0,width:.3,seed:0,road:true}
  const car={x:7,z:4,u:1,v:0,speed:9}
  assert.equal(wake(b,car),0)
  assert.ok(wake(b,{...car,service:{coach:true}}))
})

test('yard scars survive more than 32 deposits and camera moves, then fade',()=>{
  const fire=burnTrail(),first={x:0,z:0,dx:1.8,dz:0,width:1,road:false,seed:0}
  fire.ignite(first,[],0,0,(x,z)=>Math.abs(x)<=4&&Math.abs(z)<=4)
  for(let i=0;i<30;i++)fire.step(.1,false)
  assert.equal(fire.yard.size,81)
  ashWindow(fire,0,0)
  const bits=ashes.value.slice()
  assert.equal([...bits].flatMap(n=>n.toString(16).split('')).filter(n=>n==='f').length,81)
  ashWindow(fire,90,90)
  assert.equal(ashOrigin.value[2],0)
  ashWindow(fire,0,0)
  assert.deepEqual(ashes.value,bits)
  fire.step(returnTime,false)
  ashWindow(fire,0,0)
  assert.equal(ashOrigin.value[2],0)
})
