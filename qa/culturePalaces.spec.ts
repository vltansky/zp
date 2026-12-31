import {roofDeck,roofTop} from '../src/roofTops.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {targets} from './shopTargets.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {canopy,parasols,retroId,street} from '../src/retroPlan.ts'

// Issues #245, #246, #248 and #251, docs/places/culture-palaces.md and docs/places/retro.md.
const {city,world}=surveyWorld
const [far,near]=street,l=Math.hypot(near[0]-far[0],near[1]-far[1])
const u=(near[0]-far[0])/l,v=(near[1]-far[1])/l
const at=(x:number,d:number):[number,number]=>[far[0]+x*u-d*v,far[1]+x*v+d*u]
const walker=(p:[number,number],r=.3)=>world.wall(...p,r,world.height(...p),true)

test('the terrace of «Ретро» is open to walkers and closed to cars',()=>{
  assert.ok(city.buildings.some(b=>b.id===retroId&&b.name==='Ретро'))
  // In beside the sign, between the parasols and along the canopy.
  for(const [x,d] of [[10.5,1],[10.5,-1],[10.5,-3.8],[3.3,-3.8],[6.5,-3.8]] as const)assert.ok(!walker(at(x,d)),`${x},${d}`)
  for(const [x,d] of parasols)assert.ok(walker(at(x,d)),`table ${x},${d}`)
  assert.ok(walker(at((canopy.from+canopy.to)/2,-3)),'canopy')
  assert.ok(walker(at(5,-.25)),'rail')
  assert.ok(walker(at(10.5,-3.8),.93),'cars stay out')
})

test('Metalurhiv: walkers reach the doors and cross behind the eight piers, cars stay outside',()=>{
  const front=(a:number,d:number):[number,number]=>[-398.765+.774*a-.633*d,-1241.685+.633*a+.774*d]
  for(let i=0;i<36;i++)assert.ok(!walker(front(0,9-.24*i)),'entry '+i)
  for(let i=-12;i<=12;i++)assert.ok(!walker(front(i,1.6)),'arcade '+i)
  assert.ok(walker(front(0,.1)),'lobby wall')
  assert.ok(walker(front(0,4),.93),'car')
  for(const sign of [-1,1])for(const [a,d] of [[2.9,5.8],[8.7,5.1],[14.5,3.5],[20,1]]){
    assert.ok(walker(front(sign*a,d)),'pier '+sign*a)
    assert.ok(!walker(front(sign*a,d+1.3)),'square '+sign*a)
  }
})

// The renderers find their fronts by coordinates, so a map update could lose them silently.
test('the café and culture halls draw their own fronts on the mapped outlines',async()=>{
  const out=await build({stdin:{contents:`export {buildingHooks} from './src/places/registry.ts'
    export {batches} from './src/masonry.ts'`,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {buildingHooks,batches}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
  // The building pin marks the summer terrace, not a shop window. Keep it
  // in coverage so both LODs reject a second pane over the custom entrance.
  assert.deepEqual(targets.filter(t=>t.id===retroId).map(t=>[t.name,t.owned]),[['Ретро',true]])
  for(const lod of [1,0]){
    const b=batches()
    assert.equal(buildingHooks.get(retroId).replace({b,elevation:()=>0,lod}),true)
    assert.equal(b.sign.positions.length,'КАФЕРЕТРО'.length*4*3)
  }
  for(const [id,letters] of [[165373102,36],[311086729,0],[163560005,23]] as const)for(const lod of [0,1,2]){
    const building=city.buildings.find(b=>b.id===id)!
    const turn=building.p.reduce((s,[x,z],i,p)=>{const [a,b]=p[(i+1)%p.length];return s+x*b-z*a},0)
    // Clockwise, as buildings.ts hands it over.
    const ring=turn<0?building.p:building.p.slice().reverse(),b=batches()
    const drawn=buildingHooks.get(id).shell({b,building,ring,y:0,bottom:-1,top:10,roof:0,tint:0,lod,group:{},elevation:()=>0,cap:()=>{}})
    assert.equal(drawn,true,String(id))
    if(id===163560005){
      const hall=world.city.buildings.find(b=>b.id===id)!
      const roof=roofTop({height:()=>0},hall)
      assert.equal(roofDeck(hall,roof),undefined)
      assert.ok(Math.max(...b.plain.positions.filter((_:number,i:number)=>i%3===1))<=roof.top)
    }
    assert.equal(b.sign.positions.length/3>0,letters>0)
    for(const buf of [b.plain,b.stucco,b.glass])assert.ok(buf.positions.every(Number.isFinite))
  }
})
