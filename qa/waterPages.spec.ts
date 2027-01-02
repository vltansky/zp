import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {shoreline,waterPages} from '../src/shoreline.ts'
import type {Area,Point} from '../src/types.ts'

const page=128
const box=(l:number,t:number,r:number,b:number):Point[]=>[[l,t],[r,t],[r,b],[l,b]]

test('a bent river leaves the district inside its bounding box dry',()=>{
  const area={type:'water',p:[[0,0],[1280,0],[1280,100],[100,100],[100,1280],[0,1280]]} as Area
  const reached=waterPages(area,shoreline(area),page)
  assert.ok(reached(0,0)&&reached(9,0)&&reached(0,9))
  assert.ok(!reached(5,5)&&!reached(9,9))
})

test('open water counts, and the middle of an island does not',()=>{
  const area={type:'water',p:box(0,0,2560,2560),holes:[box(640,640,1920,1920)]} as Area
  const reached=waterPages(area,shoreline(area),page)
  assert.ok(reached(2,2),'no bank is near, all of it is water')
  assert.ok(reached(4,10),'the page beside the island bank')
  assert.ok(!reached(10,10))
})

// street.ts asks about water up to 16 m past its page.
test('no page of the real map loses water that it can touch',()=>{
  const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')) as {areas:Area[]}
  let dropped=0
  for(const area of city.areas){
    if(area.type!=='water')continue
    const water=shoreline(area),reached=waterPages(area,water,page)
    const xs=area.p.map(p=>p[0]),zs=area.p.map(p=>p[1])
    const min=(a:number[])=>Math.floor(a.reduce((m,v)=>Math.min(m,v))/page),max=(a:number[])=>Math.floor(a.reduce((m,v)=>Math.max(m,v))/page)
    for(let i=min(xs);i<=max(xs);i++)for(let j=min(zs);j<=max(zs);j++){
      if(reached(i,j))continue
      dropped++
      for(let x=-16;x<=page+16;x+=8)for(let z=-16;z<=page+16;z+=8)
        assert.ok(!water(i*page+x,j*page+z),`${area.id} at page ${i},${j}`)
    }
  }
  assert.ok(dropped>5000,String(dropped))
})
