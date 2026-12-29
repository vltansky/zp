import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {candidate,floorGuesses,radius,shape} from '../src/floorGuess.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const guesses=floorGuesses(city.buildings)

test('a guess never replaces a mapped storey count or height',()=>{
  const byId=new Map(city.buildings.map(b=>[b.id,b]))
  for(const id of guesses.keys()){
    const b=byId.get(id)!
    assert.ok(candidate(b),`${id} is not a guess target`)
    assert.equal(b.levels,undefined)
    assert.equal(b.height,undefined)
  }
})

test('flats never take a storey count from garages, shops or houses',()=>{
  const flats=new Set(['apartments','residential','dormitory'])
  const known=city.buildings.filter(b=>b.levels)
  for(const b of city.buildings.filter(b=>flats.has(b.type)&&guesses.has(b.id))){
    const s=shape(b.p)
    const kin=known.filter(n=>flats.has(n.type)&&Math.hypot(shape(n.p).x-s.x,shape(n.p).z-s.z)<=radius)
    assert.ok(kin.some(n=>n.levels===guesses.get(b.id)),`${b.id} has no flat neighbour with ${guesses.get(b.id)} storeys`)
  }
})

// Whole-class hold-out: hide each mapped count, guess it without any
// neighbour in the same 250 m square, and compare the drawn storeys.
test('guessed storeys beat the type default on hidden mapped counts',()=>{
  const block=250
  const square=(b:{p:[number,number][]})=>{const {x,z}=shape(b.p);return Math.floor(x/block)+','+Math.floor(z/block)}
  const mapped=city.buildings.filter(b=>b.levels)
  const blinds=mapped.map(b=>({b,blind:{...b,levels:undefined,height:undefined},own:square(b)}))
    .filter(({blind})=>candidate(blind))
  const own=new Map(blinds.map(({b,own})=>[b.id,own]))
  const hidden=floorGuesses(city.buildings,{targets:blinds.map(r=>r.blind),skip:(t,m)=>m.id===t.id||square(m)===own.get(t.id)})
  let n=0,before=0,after=0,tall=0,tallHit=0,tallBefore=0
  for(const {b,blind} of blinds){
    const guess=hidden.get(b.id)
    if(guess==null)continue
    const a=buildingStyle(blind).levels,c=buildingStyle({...blind,guess}).levels
    n++;before+=Math.abs(a-b.levels!);after+=Math.abs(c-b.levels!)
    if(b.levels!>=9){tall++;tallHit+=+(c===b.levels);tallBefore+=+(a===b.levels)}
  }
  assert.ok(n>=mapped.length*.6,`only ${n}/${mapped.length} hidden counts could be guessed`)
  assert.ok(after/n<=.5,`mean error ${(after/n).toFixed(2)} storeys`)
  assert.ok(after<before*.4,`guess ${(after/n).toFixed(2)} against default ${(before/n).toFixed(2)}`)
  assert.ok(tallHit>=tall*.5&&tallHit>tallBefore,`nine storeys and more: ${tallHit}/${tall} exact, default ${tallBefore}`)
})

test('the build payload carries the guesses',async()=>{
  const {gunzipSync}=await import('node:zlib')
  const {cityPayload}=await import('../cityPayload.mjs')
  const payload:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(false),'base64')).toString())
  const carried=payload.buildings.filter(b=>b.guess!=null)
  // A multipolygon can have separate shells with one OSM relation ID.
  assert.equal(new Set(carried.map(b=>b.id)).size,guesses.size)
  assert.equal(carried.length,city.buildings.filter(b=>guesses.has(b.id)).length)
  for(const b of carried)assert.equal(b.guess,guesses.get(b.id))
})
