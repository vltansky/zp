// Key-level 3-way JSON merge driver for Git:
//   git config merge.zpjson.driver "node qa/mergeJson.mjs %O %A %B"
// Cleanly merges concurrent additions/edits to distinct keys (and string arrays
// like qa/scripts.json's modules/tools), falling back to git merge-file on real conflicts.
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

export function mergeJsonValues(base,ours,theirs){
  if(same(ours,theirs))return {ok:true,value:ours}
  if(same(ours,base))return {ok:true,value:theirs}
  if(same(theirs,base))return {ok:true,value:ours}
  if(isObj(base)&&isObj(ours)&&isObj(theirs)){
    const out={}
    const keys=[...new Set([...Object.keys(ours),...Object.keys(theirs)])]
    for(const k of keys){
      const inB=k in base,inO=k in ours,inT=k in theirs
      if(inO&&inT){
        if(!inB){
          if(same(ours[k],theirs[k]))out[k]=ours[k]
          else return {ok:false}
        }else{
          const res=mergeJsonValues(base[k],ours[k],theirs[k])
          if(!res.ok)return {ok:false}
          out[k]=res.value
        }
      }else if(inO){
        if(!inB||same(base[k],ours[k])){
          if(!inB)out[k]=ours[k]
          // else theirs deleted an unchanged key -> keep deleted
        }else return {ok:false}
      }else if(inT){
        if(!inB)out[k]=theirs[k]
        else if(!same(base[k],theirs[k]))return {ok:false}
      }
    }
    return {ok:true,value:out}
  }
  if(Array.isArray(base)&&Array.isArray(ours)&&Array.isArray(theirs)&&
     [...base,...ours,...theirs].every(x=>typeof x==='string')){
    const bSet=new Set(base),oSet=new Set(ours),tSet=new Set(theirs)
    const removed=new Set([...base.filter(x=>!oSet.has(x)),...base.filter(x=>!tSet.has(x))])
    const added=[...ours.filter(x=>!bSet.has(x)),...theirs.filter(x=>!bSet.has(x))]
    const merged=[...new Set([...base.filter(x=>!removed.has(x)),...added])]
    return {ok:true,value:merged}
  }
  return {ok:false}
}

function detectIndent(raw){
  const m=raw.match(/\n([ \t]+)"/)
  return m?m[1]:'  '
}

export function mergeJsonFiles(basePath,oursPath,theirsPath){
  const oursRaw=readFileSync(oursPath,'utf8')
  try{
    const base=JSON.parse(readFileSync(basePath,'utf8'))
    const ours=JSON.parse(oursRaw)
    const theirs=JSON.parse(readFileSync(theirsPath,'utf8'))
    const merged=mergeJsonValues(base,ours,theirs)
    if(merged.ok){
      const indent=detectIndent(oursRaw)
      const trailing=oursRaw.endsWith('\n')?'\n':''
      writeFileSync(oursPath,JSON.stringify(merged.value,null,indent)+trailing)
      return 0
    }
  }catch{}
  const fb=spawnSync('git',['merge-file',oursPath,basePath,theirsPath],{stdio:'inherit'})
  return fb.status??1
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [basePath,oursPath,theirsPath]=process.argv.slice(2)
  if(!basePath||!oursPath||!theirsPath){
    console.error('Usage: node qa/mergeJson.mjs <base> <ours> <theirs>')
    process.exit(2)
  }
  process.exitCode=mergeJsonFiles(basePath,oursPath,theirsPath)
}
