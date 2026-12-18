import {existsSync,readFileSync,mkdirSync,writeFileSync,renameSync} from 'node:fs'
import {resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {World} from '../src/geography.ts'
import {Queue} from './campaign.ts'
import {survey,coverageMap} from './reconstruction.ts'
import {attachPhotos,digest,locatePhoto,tileSlice} from './fieldPack.ts'
import photos from './periodPhotos.json' with {type:'json'}

const [folder,command,...args]=process.argv.slice(2)
if(!folder||!command)throw Error('pnpm survey FOLDER sync|status|claim|claim-photo|submit|reconcile|review|pending|merge')
mkdirSync(folder,{recursive:true})
const file=name=>resolve(folder,name)
const db=new DatabaseSync(file('campaign.sqlite'))
const q=new Queue(db)
const print=value=>console.log(JSON.stringify(value,null,2))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const save=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n')
function sourceMap(){
  const raw=readFileSync('data/city.json')
  return {city:JSON.parse(raw),cityHash:digest(raw)}
}
function inventory(){
  const {city,cityHash}=sourceMap()
  const source=file('evidence.jsonl')
  const extra=existsSync(source)?readFileSync(source,'utf8').split('\n').filter(s=>s.trim()).map(s=>JSON.parse(s)):[]
  const rows=survey(new World(city).city.buildings,city.buildings,extra)
  const local=file('periodPhotos.json')
  attachPhotos(rows,existsSync(local)?[...photos,...read(local)]:photos)
  return {city,cityHash,rows}
}
try{
  if(command==='sync'){
    const {city,cityHash,rows}=inventory()
    const dated=rows.filter(r=>r.photos.length)
    const tiles=new Set(rows.map(r=>r.tile))
    const period={tiles:tiles.size,datedTiles:new Set(dated.map(r=>r.tile)).size,shells:dated.length,
      sources:new Set(dated.flatMap(r=>r.photos.map(p=>p.source))).size,
      local:new Set(dated.flatMap(r=>r.photos.filter(p=>locatePhoto(p,folder).local).map(p=>p.sha256))).size}
    q.sync(rows,cityHash)
    const districts=new Map(),families=new Map()
    for(const r of rows){
      for(const [index,key] of [[districts,r.district],[families,r.family]]){
        const group=index.get(key)??{key,total:0,source:0,match:0,inspect:0}
        group.total++;group[r.action]++;index.set(key,group)
      }
    }
    const report={raw:city.buildings.length,total:rows.length,period,districts:[...districts.values()],families:[...families.values()]}
    writeFileSync(file('inventory.jsonl'),rows.map(r=>JSON.stringify(r)+'\n').join(''))
    writeFileSync(file('coverage.geojson'),JSON.stringify(coverageMap(rows))+'\n')
    save(file('coverage.json'),report)
    print({total:rows.length,period,zones:districts.size,families:families.size,pilot:['pravdy','poliak'].map(k=>districts.get(k))})
  }else if(command==='status')print(q.status())
  else if(command==='pending')print(q.pending().map(row=>({...row,patch:row.patch&&JSON.parse(row.patch)})))
  else if(command==='claim'||command==='claim-photo'){
    const [agent,tokens,budget,district,minutes='60']=args
    const {city,cityHash}=sourceMap()
    const prepare=job=>{
      const path=file('packs/'+job.ticket)
      const refs=job.photos.map(p=>locatePhoto(p,folder))
      mkdirSync(path,{recursive:true})
      save(resolve(path,'tile.json'),{...job,photos:refs,cityHash,osm:tileSlice(city,job)})
      save(resolve(path,'patch.json'),{key:job.key,revision:job.revision,photo:refs[0]?.id,observed:'',uncertainty:'',openings:[]})
    }
    const job=q.claim(agent,Number(tokens),Number(budget),Date.now(),Number(minutes)*60000,district,{dated:command==='claim-photo',cityHash,prepare})
    print(job?{...job,pack:file('packs/'+job.ticket)}:{available:false,...q.status()})
  }else if(command==='submit'&&args.length===4){
    q.submitPatch(args[0],Number(args[1]),args[2],read(args[3]));print(q.status())
  }else if(command==='submit'||command==='reconcile'){
    if(args.length!==3)throw Error('Expected ticket, spent and proof')
    q[command](args[0],Number(args[1]),args[2]);print(q.status())
  }else if(command==='review'){
    if(!['accept','revise'].includes(args[2]))throw Error('Use accept or revise')
    q.review(args[0],args[1],args[2]==='accept',args[3]);print(q.status())
  }else if(command==='merge'){
    const patches=q.patches(inventory().rows)
    const tmp=file('merged-'+process.pid+'.tmp')
    save(tmp,patches)
    renameSync(tmp,file('merged.json'))
    print({file:file('merged.json'),accepted:Object.keys(patches).length})
  }else throw Error('Unknown campaign command')
}finally{db.close()}
