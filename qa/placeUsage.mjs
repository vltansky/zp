// Local, opt-in. Only the current thread's latest accounting event is relevant.
// Never copy messages, paths or thread identifiers into a handoff.
import {closeSync,fstatSync,openSync,readSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {createHash} from 'node:crypto'

export function usageSnapshot(id=process.env.CODEX_THREAD_ID,home=process.env.CODEX_HOME||join(homedir(),'.codex')){
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))return null
  try{
    const d=new Date(parseInt(id.replaceAll('-','').slice(0,12),16))
    const dir=join(home,'sessions',String(d.getFullYear()),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0'))
    const file=readdirSync(dir,{withFileTypes:true}).find(f=>f.isFile()&&f.name.startsWith('rollout-')&&f.name.endsWith('-'+id+'.jsonl'))
    if(!file)return null
    const fd=openSync(join(dir,file.name),'r')
    try{
      const size=fstatSync(fd).size,buf=Buffer.alloc(Math.min(size,2**20))
      readSync(fd,buf,0,buf.length,size-buf.length)
      for(const line of buf.toString().split('\n').reverse()){
        if(!line.startsWith('{"timestamp":')||!line.includes('"type":"token_count"'))continue
        let record
        try{record=JSON.parse(line)}catch{continue}
        const u=record.payload?.info?.total_token_usage
        if(record.type!=='event_msg'||record.payload.type!=='token_count'||!u)continue
        const {input_tokens:input,cached_input_tokens:cached,output_tokens:output}=u
        if([input,cached,output].every(Number.isSafeInteger)&&cached<=input)
          return {session:createHash('sha256').update(id).digest('hex'),input,cached,output}
      }
    }finally{closeSync(fd)}
  }catch{/* unavailable on CI or outside the local app */}
  return null
}

export function usageDelta(a,b){
  if(!a||!b||a.session!==b.session)return null
  const cached=b.cached-a.cached,uncached=b.input-a.input-cached,output=b.output-a.output
  return [cached,uncached,output].every(n=>Number.isSafeInteger(n)&&n>=0)?{cached,uncached,output}:null
}
