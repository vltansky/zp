import route from './polyakViews.json' with {type:'json'}
import quarter from './quarterViews.json' with {type:'json'}
import stops from './transitViews.json' with {type:'json'}
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Check sideways views separately so that finishing one facade never hides
// the condition of the opposite frontage or the street between landmarks.
const side=route.map((c,i)=>({...c,id:'side-'+c.id,yaw:c.yaw+(i%2?1.28:-1.28),pitch:-.11}))
const fixed=[...quarter,...route,stops.find(c=>c.id==='opposite')]
const probes=['second','from-entrance','left','route-kiosk','twins','opposite',
  'polyak-out-80','polyak-out-200','polyak-out-280','polyak-out-360','polyak-back-400']
const extra=[...side]
for(const [light,hour,weather] of [['morning',8.5,'Clear'],['evening',19,'Clear'],['night',21.5,'Clear'],['cloud',14,'Overcast']]){
  for(const id of probes){
    const pose=fixed.find(c=>c.id===id)
    assert.ok(pose,id)
    extra.push({...pose,id:light+'-'+id,hour,weather})
  }
}
const views={fixed,extra,all:[...fixed,...extra]}
const [name,output]=process.argv.slice(2)
if(!views[name]||!output)throw Error('node qa/districtViews.mjs fixed|extra|all OUTPUT.json')
assert.equal(new Set(views.all.map(c=>c.id)).size,views.all.length)
writeFileSync(output,JSON.stringify(views[name],null,2)+'\n')
console.log(views[name].length,'cameras')
