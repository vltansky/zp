import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {World} from '../src/geography.ts'
import {Queue} from './campaign.ts'
import {survey,coverageMap} from './reconstruction.ts'

const [folder,command,...args]=process.argv.slice(2)
if(!folder||!command)throw Error('pnpm survey FOLDER sync|status|claim|submit|reconcile|review|pending')
mkdirSync(folder,{recursive:true})
const file=name=>resolve(folder,name)
const db=new DatabaseSync(file('campaign.sqlite'))
const q=new Queue(db)
const print=value=>console.log(JSON.stringify(value,null,2))
try{
  if(command==='sync'){
    const city=JSON.parse(readFileSync('data/city.json','utf8'))
    const source=file('evidence.jsonl')
    const extra=existsSync(source)?readFileSync(source,'utf8').split('\n').filter(s=>s.trim()).map(s=>JSON.parse(s)):[]
    const rows=survey(new World(city).city.buildings,city.buildings,extra)
    q.sync(rows)
    const districts=new Map(),families=new Map()
    for(const r of rows){
      for(const [index,key] of [[districts,r.district],[families,r.family]]){
        const group=index.get(key)??{key,total:0,source:0,match:0,inspect:0}
        group.total++;group[r.action]++;index.set(key,group)
      }
    }
    const report={raw:city.buildings.length,total:rows.length,districts:[...districts.values()],families:[...families.values()]}
    writeFileSync(file('inventory.jsonl'),rows.map(r=>JSON.stringify(r)+'\n').join(''))
    writeFileSync(file('coverage.geojson'),JSON.stringify(coverageMap(rows))+'\n')
    writeFileSync(file('coverage.json'),JSON.stringify(report,null,2)+'\n')
    print({total:rows.length,zones:districts.size,families:families.size,pilot:['pravdy','poliak'].map(k=>districts.get(k))})
  }else if(command==='status')print(q.status())
  else if(command==='pending')print(q.pending())
  else if(command==='claim'){
    const [agent,tokens,budget,district,minutes='60']=args
    const job=q.claim(agent,Number(tokens),Number(budget),Date.now(),Number(minutes)*60000,district)
    print(job??{available:false,...q.status()})
  }else if(command==='submit'||command==='reconcile'){
    q[command](args[0],Number(args[1]),args[2]);print(q.status())
  }else if(command==='review'){
    if(!['accept','revise'].includes(args[2]))throw Error('Use accept or revise')
    q.review(args[0],args[1],args[2]==='accept',args[3]);print(q.status())
  }else throw Error('Unknown campaign command')
}finally{db.close()}
