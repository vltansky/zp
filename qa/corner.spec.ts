import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,nearest} from '../src/geography.ts'
import {enclosures} from '../src/enclosures.ts'
import type {City,Point} from '../src/types.ts'
import type {Blocker} from '../src/street.ts'
import {paths} from '../src/paths.ts'
const survey:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(survey)

test('set the kiosk back from the road and leave the gap beside it open',()=>{
  for(const lod of [0,1]){
    const blocks:Blocker[]=[]
    enclosures(world,world.near(-4,-180),lod,blocks)
    const hits=(x:number,z:number)=>blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.32)
    assert.ok(!hits(-2.08,-182.74),'old curbside kiosk still solid')
    assert.ok(hits(-1.06,-178.65),'registered kiosk position is empty')
    assert.ok(!hits(-4.15,-180.32),'walkway west of the municipal point must be open')
    for(const [x,z] of [[-9.1,-180.5],[-13,-175.8],[-17,-170.4]])assert.ok(!hits(x,z))
  }
})

test('the gap has a continuous cut-through from Pravdy to the inside of the elbow',()=>{
  const walks:Point[][]=[]
  let line:Point[]=[]
  paths({save(){},restore(){},translate(){},rotate(){},fillRect(){},
    beginPath(){line=[]},moveTo(x:number,z:number){line.push([x,z])},lineTo(x:number,z:number){line.push([x,z])},
    closePath(){},fill(){},stroke(){walks.push(line)}} as unknown as CanvasRenderingContext2D,world)
  const on=(w:Point[],p:Point)=>w.some((q,i)=>i&&distance(p,nearest(...p,q,w[i-1]))<1.2)
  assert.ok(walks.some(w=>on(w,[-9.1,-180.5])&&on(w,[-16.9,-170.6])&&on(w,[-8.89,-163])))
})

test('arrival from the bridge frames the pair on the southeast side of 12 April',()=>{
  const april=world.city.places.find(p=>p.id==='april')!
  const [x,z]=april.p,[u,v]=april.target
  assert.ok(u>x&&v>z&&Math.abs(Math.atan2(u-x,z-v)-2.255)<.065)
  assert.ok(!world.wall(x,z,.43))
})
