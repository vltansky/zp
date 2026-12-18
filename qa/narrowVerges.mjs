import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {World,distance,isDrive,key,nearest} from '../src/geography.ts'
import {onPaving,pavement,walkWidth} from '../src/pavement.ts'
import narrow from './narrowViews.json' with {type:'json'}
import parallel from './parallelViews.json' with {type:'json'}

// The ribbon cameras are consecutive opposite views of one tree.
// The side cameras survey pavement without asserting a planting.
const views=process.argv[3]==='--parallel'
  ? parallel.filter(p=>p.id.startsWith('ribbon')).map((p,i)=>({...p,id:'pair'+Math.floor(i/2)+(i%2?'Back':'')}))
  : narrow
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const audit=read(process.argv[2])
const w=new World(read('data/city.json'))
assert.ok(!audit.lost&&!audit.conflicts)
const hits=new Set()
for(const a of views.filter(p=>!p.id.endsWith('Back'))){
  const b=views.find(p=>p.id===a.id+'Back')
  assert.ok(b,a.id)
  // Paired cameras straddle the same planting. Their midpoint stays on
  // the surveyed path, so a tree can move slightly along the verge.
  const mid=[(a.x+b.x)/2,(a.z+b.z)/2]
  const cell=w.near(...mid)
  assert.ok(audit.keys.includes(key(cell.i,cell.j)))
  const road=cell.edges.filter(e=>isDrive(e.r)&&!e.r.bridge)
  const paths=cell.edges.filter(e=>e.r.type==='footway'&&!e.r.bridge)
  const gap=(p,e)=>distance(p,nearest(...p,e.a,e.b))-e.r.w/2
  const lane=paths.find(e=>distance(mid,nearest(...mid,e.a,e.b))<.02)
  assert.ok(lane,a.label)
  const ground=pavement(w,cell)
  const tree=audit.trunks.find(p=>distance(p,mid)<3&&road.some(e=>gap(p,e)<1.25))
  assert.ok(tree,'Missing stem at '+a.label)
  for(const e of road)assert.ok(gap(tree,e)>.85,a.label)
  assert.ok(distance(tree,nearest(...tree,lane.a,lane.b))>walkWidth(lane.r,false)/2+.85,a.label)
  assert.ok(!onPaving(ground.walks,...tree)&&!onPaving(ground.margins,...tree),a.label)
  hits.add(tree)
}
assert.equal(2*hits.size,views.length)
console.log(hits.size,'distinct verge trees clear of both surfaces')
