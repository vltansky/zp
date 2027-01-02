// Coordinator output stays small. Complete cards, evidence and poses stay local.
import {readFileSync,writeFileSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
export function selectedWays(input){
  const ways=Array.isArray(input)?input:input?.differences
  if(!Array.isArray(ways)||!ways.every(id=>Number.isSafeInteger(id)&&id!==0))
    throw Error('Expected an integer way list or district inspect.json with differences')
  return [...new Set(ways)]
}

export async function survey(args){
  const {values:v,positionals}=parseArgs({args,allowPositionals:true,options:{
    queue:{type:'boolean'},group:{type:'string'},refs:{type:'string'}}})
  if(positionals.length!==1||v.group!==undefined&&!v.queue||v.queue&&v.refs)
    throw Error('pnpm place survey <ids.json|inspect.json> [--queue [--group name] | --refs directory]')
  const input=read(positionals[0]),ids=selectedWays(input)
  if(!ids.length)return console.log(JSON.stringify({ways:0,groups:[]}))
  const start=Date.now()
  const {groupWays}=await import('./placeGrouping.mjs')
  const {prepareSurvey}=await import('./placeSurvey.mjs')
  const {compactCard}=await import('./placePipeline.mjs')
  const batches=[]
  for(const ways of ids.length<=8?[ids]:groupWays(ids)){
    const dir=prepareSurvey(ways,{refs:v.refs})
    const {items}=read(join(dir,'inspect.json'))
    const cards=items.map(card=>compactCard(card))
    writeFileSync(join(dir,'compact.json'),JSON.stringify(cards)+'\n',{flag:'wx'})
    batches.push({dir,ways,noCamera:items.filter(i=>!i.views?.length).map(i=>i.way)})
  }
  if(v.queue){
    const {home,dispatch}=await import('./placeQueue.mjs')
    const path=home(),root=realpathSync('.'),group=v.group??input.district??'default'
    for(const batch of batches)batch.queue=dispatch(path,root,['add',join(batch.dir,'ways.json'),'--survey',batch.dir,'--group',group])
  }
  const data=batches.length===1?batches[0]:{groups:batches}
  console.log(JSON.stringify({...data,elapsedMs:Date.now()-start}))
}

export function checkReuse(target,v){
  if(v.survey!==undefined){
    if(!v.survey||v.spot!==undefined||!/^-?[1-9]\d*$/.test(target)||!Number.isSafeInteger(Number(target)))
      throw Error('--survey requires a building way ID')
  }else if(v.research!==undefined||v['refresh-on-miss'])throw Error('Pass --survey with --research or --refresh-on-miss')
}

// Research handed off after preparation is an extra source, never a recorded fact.
export async function attachResearch(out,way,folder){
  const {indexPhotos}=await import('./cityReferences.mjs')
  const entry=indexPhotos([realpathSync(folder)],new Set([way])).get(way)
  if(!entry?.length)throw Error('Missing research for way '+way)
  const file=join(out,'inspect.json'),card=read(file)
  if(card.way!==way)throw Error('Wrong research target')
  card.local=[...entry,...card.local]
  writeFileSync(file,JSON.stringify(card,null,1)+'\n')
}
