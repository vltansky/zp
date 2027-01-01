import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,ids,shard,shards}=workerData
  const {district,world}=await createHeadlessWorld(rawCity)
  const wanted=new Set(ids),plates=[]
  let cells=0
  const entries=[...world.cells.entries()].filter(([,cell])=>cell.buildings.some(b=>wanted.has(b.id)))
    .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  for(const [key,cell] of entries.filter((_,idx)=>idx%shards===shard)){
    const {i,j}=cell
    district.update((i+.5)*128,(j+.5)*128,0,0)
    district.queue=[{i,j,lod:0,priority:0}]
    district.load(Infinity)
    const tile=district.pages.get(key)
    cells++
    for(const p of tile.group.children[1].userData.plates){
      const {x,z,nx,nz}=p
      const first=world.wall(x+nx*.72,z+nz*.72,.19)
      plates.push({...p,grade:world.height(x,z),blocked:!!first})
    }
  }
  parentPort.postMessage({cells,plates})
}else{
  const out=process.argv[2]??'dist/plates'
  const records=JSON.parse(await readFile('data/plates.json','utf8'))
  const candidates=new Map(records.map(row=>[row[0],row]))
  assert.equal(candidates.size,records.length)
  const rawCity=await indexedCityJson()
  const ids=[...candidates.keys()]
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,ids,shard,shards})))
  const report={
    cells:parts.reduce((n,p)=>n+p.cells,0),
    plates:parts.flatMap(p=>p.plates),
    lost:false,
  }
  const errors=[]
  await mkdir(out,{recursive:true})
  await writeFile(out+'/survey.json',JSON.stringify(report))
  const {plates}=report
  const modern=plates.filter(p=>p.style)
  console.log({cells:report.cells,plates:plates.length,modern:modern.length,obstructed:plates.filter(p=>p.blocked).length})
  assert(!plates.some(p=>p.blocked))
  assert(!report.lost)
  assert.equal(new Set(plates.map(p=>p.id)).size,plates.length)
  for(const p of plates){
    const row=candidates.get(p.id)
    assert.equal(p.n,row[1].toUpperCase())
    assert.equal(p.style,row[4])
    assert(p.y-p.grade-p.h/2>=1.499&&p.y-p.grade+p.h/2<3.951)
  }
  const six=plates.find(p=>p.id===138150860),post=plates.find(p=>p.id===112577435)
  assert(six&&six.n==='6'&&six.x>26.5&&six.x<26.8)
  assert(post&&post.n==='186'&&post.style==='voz-sob'&&post.x>1547&&post.x<1548)
  assert.deepEqual(errors,[])
}
