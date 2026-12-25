import assert from 'node:assert/strict'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {bazaars} from '../src/bazaarGrounds.ts'
import {drawBazaars,bazaarAisles} from '../src/bazaars.ts'
import {nearStem} from '../src/stemClearance.ts'
import type {Batch,Blocker} from '../src/street.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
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
  assert.equal(blocks.length,2*bazaars.reduce((n,b)=>n+b.limit+1,0))
  for(const [x,z] of trunks){
    assert.ok(!blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.15),String([x,z]))
  }
})

test('shoppers pass the two affected trees without losing either aisle',()=>{
  obstacles(2)
  const lines=bazaarAisles(w,[0,0],20000)
  // The photographed shed and stores on Гончаренка replace twelve short aisles.
  assert.equal(lines.length,73)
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
