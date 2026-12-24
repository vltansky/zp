import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {walls,shopfronts,pavedFronts} from '../src/storefronts.ts'
import {World} from '../src/geography.ts'
import {clockBanks} from '../src/clockPlan.ts'
import {fanlight} from '../src/fanlight.ts'
import {occupied} from '../src/distantWindows.ts'

const city=new World(JSON.parse(readFileSync('data/city.json','utf8'))).city
const clock=city.buildings.find(b=>b.id===92417267)!

test('the two shop wings stop at the clock portal, tower and courtyard',()=>{
  const edges=walls(clock).filter(({a,end})=>clockBanks(clock,a,end))
  assert.deepEqual(edges.map(e=>clock.p.indexOf(e.a)),[9,8,6,5,4])
  const stores=edges.flatMap(e=>shopfronts.get(clock)?.get(e.a)??[])
  // Пинта and the chocolate workshop are dated 2016; GINZA and Булка are
  // later tenants with unsigned frontages (src/cafeCatalogue.ts), as are
  // Ощад Банк (mapped 2025) and Lviv Croissants (no branch before 2017).
  // The dedicated Pinta model owns the avenue terrace and brewery entrance.
  // Unison Bank, Pietro Filipi and Освіта come from the August 2016 panoramas.
  assert.equal(stores.length,7)
  assert.ok(edges.some(e=>pavedFronts(clock)?.get(e.a)?.some(f=>!f.name)))
  for(const {a,end,length} of edges){
    const plan=clockBanks(clock,a,end)!
    assert.equal(clockBanks(clock,end,a),undefined)
    assert.equal(clockBanks({...clock,id:0},a,end),undefined)
    assert.ok(length/plan.count>2.9&&length/plan.count<4.3)
    for(const i of plan.pairs)assert.ok(i>=0&&i+1<plan.count&&!plan.pairs.includes(i+1))
  }
})

test('the bank and supermarket have arched panes between the projecting piers',()=>{
  const p=clockBanks(clock,clock.p[9],clock.p[8])!
  const edge=walls(clock).find(e=>e.a===clock.p[9])!
  for(const s of shopfronts.get(clock)!.get(edge.a)!.filter(s=>s.name==='Ощад Банк'||s.name.startsWith('Thrash'))){
    const span=edge.length/p.count
    const width=s.name==='Ощад Банк'?7.11:s.width
    const bays=p.pairs.flatMap(i=>[i,i+1])
    const arches=Array.from({length:p.count},(_,i)=>i).filter(i=>!bays.includes(i))
    assert.ok(arches.some(i=>Math.abs((i+.5)*span-s.center)<width/2),s.name)
  }
})

test('four gables on the approach to the clock line up with the November street view',()=>{
  const p=clockBanks(clock,clock.p[9],clock.p[8])!
  // x positions marked on the 1120px front photo. Use a fixed pose so
  // changing the bay count cannot make a missing gable pass by refitting.
  const projected=p.pairs.slice(-4).map(i=>{
    const t=(i+1)/p.count
    const x=344.01-82.59*t-276.515,z=-227.35-67.42*t+347.213
    const yaw=-2.742135
    const depth=Math.sin(yaw)*x-Math.cos(yaw)*z
    return 560+634*(Math.cos(yaw)*x+Math.sin(yaw)*z)/(.972*depth+5)
  })
  for(const [i,x] of [50,160,309,445].entries())assert.ok(Math.abs(projected[i]-x)<14,projected.join(','))
})

test('fanlights sample only one pane with the same night state as the window below',()=>{
  for(let i=0;i<12;i++){
    const {u,v}=fanlight(i)
    const tile=Math.floor(u*4)+4*(3-Math.floor(v*4))
    assert.ok(tile<12)
    assert.equal(occupied.has(tile),occupied.has(i))
    assert.ok(Math.floor((u+.079)*4)===Math.floor(u*4))
    assert.ok(Math.floor((v+.14)*4)===Math.floor(v*4))
  }
})
