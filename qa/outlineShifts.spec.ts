import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City,Point} from '../src/types.ts'

const read=(f:string)=>JSON.parse(readFileSync(`data/${f}`,'utf8'))
const {shifts}=read('outlineShifts.json') as {shifts:{by:Point;ways:number[]}[]}
// First corner in the OSM extract, before the shift.
const mapped=new Map<number,Point>([[788493492,[2153.87,-5424.23]],[788493495,[2135.97,-5467.88]],[791107335,[2160,-5408.18]],
  [791107336,[2146.65,-5439.1]],[791107337,[2141.37,-5454.07]],[791107338,[2128.96,-5486.96]]])

test('shifted outlines are applied once, and their addresses follow',()=>{
  const buildings=new Map((read('city.json') as City).buildings.map(b=>[b.id,b]))
  const addresses=readFileSync('data/addresses.json','utf8')
  assert.deepEqual(shifts.flatMap(s=>s.ways).sort(),[...mapped.keys()].sort())
  for(const {by,ways} of shifts)for(const way of ways){
    const {p}=buildings.get(way)!,from=mapped.get(way)!
    assert.ok(Math.hypot(p[0][0]-from[0]-by[0],p[0][1]-from[1]-by[1])<.02,String(way))
    const [,x,z]=addresses.match(new RegExp(`(-?[\\d.]+),(-?[\\d.]+),"w${way}"`))!.map(Number)
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
    assert.ok(x>Math.min(...xs)&&x<Math.max(...xs)&&z>Math.min(...zs)&&z<Math.max(...zs),`${way} address`)
  }
})
