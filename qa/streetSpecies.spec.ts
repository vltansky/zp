import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,nearest} from '../src/geography.ts'
import {roadsideSpecies,viewedStreets} from '../src/streetSpecies.ts'
import {Species} from '../src/treeSurvey.ts'

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')),w=new World(city)
// The outer kerb of the named road near [x,z], on a compass side. A divided
// road is two ways, so take the one furthest out on that side.
function kerb(name:string,x:number,z:number,bearing:number):[number,number]{
  const a=bearing*Math.PI/180,sx=Math.sin(a),sz=-Math.cos(a)
  let best=-Infinity,at:[number,number]=[0,0]
  for(const e of w.near(x,z).edges){
    if(e.r.name!==name)continue
    const [mx,mz]=nearest(x,z,e.a,e.b)
    if(Math.hypot(mx-x,mz-z)>30)continue
    const len=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),nx=-(e.b[1]-e.a[1])/len,nz=(e.b[0]-e.a[0])/len
    const s=(nx*sx+nz*sz>0?1:-1)*(e.r.w/2+2),p:[number,number]=[mx+nx*s,mz+nz*s]
    const out=(p[0]-x)*sx+(p[1]-z)*sz
    if(out>best){best=out;at=p}
  }
  return at
}
const at=(p:[number,number],h:number,seed=7)=>roadsideSpecies(w.near(...p).edges,...p,h,seed)

test('every viewed street is a named road of the map',()=>{
  const names=new Set(city.roads.map((r:{name?:string})=>r.name))
  assert.deepEqual(viewedStreets.filter(n=>!names.has(n)),[])
})
test('Peremohy keeps poplars on one kerb only',()=>{
  // Facing 129 degrees the poplars stood on the right, to the south-west.
  assert.equal(at(kerb('вулиця Перемоги',-501,105,219),18),Species.poplar)
  assert.equal(at(kerb('вулиця Перемоги',-501,105,39),18),Species.acacia)
  assert.equal(at(kerb('вулиця Перемоги',-501,105,219),6),Species.maple)
})
test('the reading ends where nobody looked',()=>{
  assert.equal(at(kerb('вулиця Перемоги',3000,2330,219),18),undefined)
  assert.equal(roadsideSpecies([],0,0,10,1),undefined)
})
