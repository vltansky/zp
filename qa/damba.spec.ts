import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'
const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const pt=(u:number,d=0):Point=>[2614.73+.804*u-.595*d,1581.45+.595*u+.804*d]
test('avenue grade follows the city spot heights on both halves of the embankment',()=>{
 for(const [u,h] of [[0,67],[210,57],[320,51.1],[412,46.4],[540,40.5],[632,37.2],[742,36.3],[808,35.8]]){
   const elevations=[-6,4].map(d=>world.ground(...pt(u,d)))
   for(const y of elevations)assert.ok(Math.abs(y-h)<1.12,u+' height '+y+' expected '+h)
   assert.ok(Math.abs(elevations[0]-elevations[1])<.31,'cross slope at '+u)
 }
})
test('Peremohy and the watercourse are below separate spans',()=>{
 for(const [u,grade] of [[258,45.5],[600,21]]){
    const p=pt(u,-2)
    assert.ok(Math.abs(world.height(...p)-grade)<1.5)
    assert.ok(world.ground(...p)>world.height(...p)+6)
 }
})
test('a player approaching from below stays on Peremohy',()=>{
 for(const id of [351112601,529062062]){
   const road=city.roads.find(r=>r.id===id)!
   const [[x,z],[u,v]]=road.p.filter(([a,b])=>Math.hypot(a-2825,b-1736)<75)
   let y=world.height(x,z)
   for(let i=1;i<=400;i++){
     const a=x+(u-x)*i/400,b=z+(v-z)*i/400
     const next=world.ground(a,b,y)
     assert.ok(Math.abs(y-next)<.09)
     assert.ok(Math.abs(next-world.height(a,b))<.1)
     y=next
   }
 }
})
