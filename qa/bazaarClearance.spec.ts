import {marketPoint,molodizhna} from '../src/places/scenery/molodizhnaMarket.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {World,distance,nearest} from '../src/geography.ts'
import {bazaars,within} from '../src/bazaarGrounds.ts'
import {drawBazaars,bazaarAisles} from '../src/bazaars.ts'
import {nearStem} from '../src/stemClearance.ts'
import type {Batch,Blocker} from '../src/street.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const w=packedWorld.world
const cells=new Set<ReturnType<World['near']>>()
for(const b of bazaars){
  const xs=b.ground.map(p=>p[0]),zs=b.ground.map(p=>p[1])
  for(let i=Math.floor(Math.min(...xs)/128);i<=Math.floor(Math.max(...xs)/128);i++)
    for(let j=Math.floor(Math.min(...zs)/128);j<=Math.floor(Math.max(...zs)/128);j++)cells.add(w.at(i,j))
}

// Independent trunk observations from the near-detail street pass, including
// the shifted crown beside the hall. No tree should move to fit the stalls.
const trunks:Point[]=[[1495.25,1938.25],[1504.25,1945.75],[1298.75,125.25],[1307.15,116.25],
  [1254.75,82.75],[-226.75,-1478.25],[1512.75,1956.25],[-201.75,-1478.75]]
const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>ctx})}})
const batch={block(){},shadow(){},stamp(){},rod(){}} as unknown as Batch
function obstacles(lod:number){
  const blocks:Blocker[]=[]
  for(const cell of cells)for(const _ of drawBazaars(w,cell,batch,blocks,lod)){}
  return blocks
}

test('every market keeps the same collision plan and clear openings at all three levels',()=>{
  const blocks=obstacles(0)
  assert.deepEqual(obstacles(1),blocks)
  assert.deepEqual(obstacles(2),blocks)
  assert.equal(blocks.length,2*bazaars.reduce((n,b)=>n+b.limit+(b.gate?1:0),0))
  for(const [x,z] of trunks){
    assert.ok(!blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.15),String([x,z]))
  }
})

test('shoppers pass the two affected trees without losing either aisle',()=>{
  obstacles(2)
  const lines=bazaarAisles(w,[0,0],20000)
  // The photographed shed and stores on Гончаренка replace twelve short aisles.
  const ground=bazaars.find(b=>b.osm==='w697411070')!.ground
  const added=lines.filter(line=>line.every(p=>within(...p,ground)))
  assert.equal(added.length,2)
  const yu=bazaars.find(b=>b.osm==='w98977350')!.ground
  const covered=lines.filter(line=>line.every(p=>within(...p,yu)))
  assert.equal(covered.length,5)
  const west=bazaars.filter(b=>b.osm==='w99145206'||b.osm==='w98944323')
  const rows=lines.filter(line=>west.some(b=>line.every(p=>within(...p,b.ground))))
  assert.equal(rows.length,9)
  // The six previous Malyi aisles were included in the citywide 73.
  const malyi=bazaars.find(b=>b.osm==='w179278321')!
  const trading=lines.filter(line=>line.every(p=>within(...p,malyi.ground)))
  assert.equal(trading.length,7)
  assert.ok(trading.some(line=>line.some(([x,z])=>Math.hypot(x-4116,z-2791)<16)))
  const market=lines.filter(line=>line.every(p=>within(...p,molodizhna.ground)))
  assert.equal(market.length,9)
  assert.equal(lines.length-added.length-covered.length-rows.length-trading.length-market.length,67)
  for(const p of trunks.slice(4,6)){
    assert.ok(lines.some(([a,b])=>distance(p,nearest(...p,a,b))<1),String(p))
  }
  for(const [a,b] of lines){
    for(const p of trunks)assert.ok(distance(p,nearest(...p,a,b))>.5,String(p))
    const n=Math.ceil(distance(a,b)/.1)
    for(let i=0;i<=n;i++){
      const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n
      assert.ok(!nearStem(w,x,z,.5),String([x,z]))
    }
  }
})

test('Tenisna gate posts, both approaches and cardboard pads share one unobstructed ground',()=>{
  const market=bazaars.find(b=>b.osm==='w697411070')!
  const pads:Point[]=[],blocks:Blocker[]=[]
  const sample={...batch,block(x:number,_:number,z:number,width:number,h:number){
    if(width===.84&&h===.018)pads.push([x,z])
  }} as unknown as Batch
  for(const cell of cells)for(const _ of drawBazaars(w,cell,sample,blocks,0)){}
  assert.ok(pads.length>0&&pads.length<=26)
  for(const [x,z] of pads){
    assert.ok(within(x,z,market.ground))
    assert.ok(!w.wall(x,z,.32))
    assert.ok(!blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.32))
  }
  const gate=blocks.filter(([x,z,r])=>r===.2&&Math.hypot(x-2758,z+5212)<4)
  assert.equal(gate.length,2)
  assert.ok(Math.abs(distance([gate[0][0],gate[0][1]],[gate[1][0],gate[1][1]])-6.6)<.01)
  for(let s=-22;s<=13;s+=.25){
    const x=2777.6+.926005*s-.377511*7,z=-5213.3-.377511*s-.926005*7
    assert.ok(!w.wall(x,z,.32))
    assert.ok(!blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.32))
  }
})

test('Poshtova reaches a Malyi market aisle on foot between the two low pavilions',()=>{
  const blocks=obstacles(0)
  const east:Point=[4116,2791]
  const aisle=bazaarAisles(w,east,30).find(line=>line.some(p=>distance(east,p)<16))!
  assert.ok(aisle)
  const [start,end]=[...aisle].sort((a,b)=>distance(east,a)-distance(east,b))
  for(const [a,b,r] of [[east,start,1],[start,end,.4]] as const){
    for(let i=0;i<=160;i++){
      const x=a[0]+(b[0]-a[0])*i/160,z=a[1]+(b[1]-a[1])*i/160
      assert.ok(!w.wall(x,z,r)&&!nearStem(w,x,z,r),String([x,z]))
      assert.ok(!blocks.some(([u,v,d])=>Math.hypot(u-x,v-z)<r+d),String([x,z]))
    }
  }
})

test('Molodizhna stays drivable and both reported positions reach the rows',()=>{
  const blocks=obstacles(0)
  for(const [a,b,r] of [
    [marketPoint(-4,8),marketPoint(-4,56),1.2],
    [[3819,-5095],marketPoint(0,13),.4],
    [marketPoint(0,13),marketPoint(35,13),.4],
    [[3848,-5096],marketPoint(22,22),.4],
    [marketPoint(0,22),marketPoint(35,22),.4]
  ] as const){
    for(let i=0;i<=160;i++){
      const x=a[0]+(b[0]-a[0])*i/160,z=a[1]+(b[1]-a[1])*i/160
      assert.ok(!w.wall(x,z,r)&&!nearStem(w,x,z,r),String([x,z]))
      assert.ok(!blocks.some(([u,v,d])=>Math.hypot(u-x,v-z)<r+d),String([x,z]))
    }
  }
})
