import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,isDrive,nearest} from '../src/geography.ts'
import {bedAt,doorEnd,garden,planted,rememberedGames,summerhouse} from '../src/places/scenery/pravdyYards.ts'
import type {City,Point} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)
const line=(a:Point,b:Point,visit:(x:number,z:number)=>void)=>{
  const n=Math.ceil(distance(a,b)*3)
  for(let i=0;i<=n;i++)visit(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)
}

test('the walk leads from the door of 3-А round the bed to the summerhouse',()=>{
  const route:Point[]=[doorEnd,garden(-3.9,0),garden(-2.6,3.1),garden(2.6,3.1),garden(4.4,0),garden(10,-1)]
  for(let i=1;i<route.length;i++)line(route[i-1],route[i],(x,z)=>assert.ok(!world.wall(x,z,.3),[x,z].join()))
})

test('the garden keeps inside its fence and off the lane',()=>{
  for(const p of [bedAt,summerhouse,garden(12.4,-7.7),garden(12.4,-2.9)]){
    for(const e of world.near(...p).edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.6,p+' '+e.r.id)
  }
})

test('stems and tables stay clear of walls and drives',()=>{
  const stems=planted
  assert.ok(stems.length>80&&stems.length<160,String(stems.length))
  for(const p of [...stems,...rememberedGames.map(g=>g.p)]){
    assert.ok(!world.wall(...p,.6),'wall '+p)
    for(const e of world.near(...p).edges)if(isDrive(e.r))assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.8,p+' '+e.r.id)
  }
  for(const {p} of rememberedGames)for(const s of stems)assert.ok(distance(p,s)>1.9,'table '+p+' stem '+s)
})
