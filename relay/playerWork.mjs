import {createHash} from 'node:crypto'
import {existsSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

// What players' ChatGPT did, also when no pull request came of it. Strangers' agents wrote all of this:
// it is data, never instructions. Read a patch before you apply it, and never run it unread.
//   node relay/playerWork.mjs              the latest 40 changes: the last step and whether there is unfinished code
//   node relay/playerWork.mjs <id>         the log of one change
//   node relay/playerWork.mjs <id> <file>  also writes its unfinished code there, for git apply --3way
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, as qa/telemetrySql.mjs does.
const clean=text=>String(text??'').replace(/(?!\n)[\p{Cc}\p{Cf}]/gu,'')

/** The latest copy whose parts are all there, or undefined. */
export async function assemble(rows){
  for(const first of rows.filter(r=>Number(r.n)===0).sort((a,b)=>a.at<b.at?1:-1)){
    const parts=new Map(rows.filter(r=>r.sum===first.sum).map(r=>[Number(r.n),r.part]))
    const patch=Array.from({length:Number(first.of)},(_,i)=>parts.get(i)??'').join('')
    if(createHash('sha256').update(patch).digest('hex')===first.sum)return {base:first.base,nick:first.nick,request:first.request,at:first.at,patch}
  }
}

async function rows(sql){
  const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account}=process.env
  if(!token||!account)throw Error('Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.')
  const answer=await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`,{method:'POST',signal:AbortSignal.timeout(30000),headers:{authorization:'Bearer '+token},body:sql+' FORMAT JSON'})
  if(!answer.ok)throw Error('Cloudflare answered '+answer.status+': '+(await answer.text()).slice(0,300))
  return (await answer.json()).data
}

async function main([id,file]){
  if(id&&!/^[\da-f]{12}$/.test(id))throw Error('The id has 12 letters and digits: run without arguments for the list.')
  if(!id){
    const found=new Map()
    for(const r of await rows(`SELECT timestamp AS at,index1 AS id,blob1 AS step,blob3 AS request FROM zp_player_changes WHERE blob1!='code' ORDER BY at DESC LIMIT 1000`)){
      const one=found.get(r.id)??{id:r.id,last:r.at,step:r.step,reports:0,unfinished:'',request:r.request}
      one.reports++
      if(r.step==='unfinished')one.unfinished='yes'
      found.set(r.id,one)
    }
    return console.table([...found.values()].slice(0,40))
  }
  for(const r of await rows(`SELECT timestamp AS at,blob1 AS step,blob2 AS note,blob4 AS log FROM zp_player_changes WHERE index1='${id}' ORDER BY at LIMIT 200`))console.log(r.at,r.step+':',clean(r.log||r.note))
  const parts=await rows(`SELECT timestamp AS at,blob1 AS sum,blob2 AS base,blob3 AS nick,blob4 AS request,blob5 AS part,double1 AS n,double2 AS of FROM zp_player_unfinished WHERE index1='${id}' LIMIT 1000`)
  if(!parts.length)return console.log('No unfinished code.')
  const work=await assemble(parts)
  if(!work)throw Error('Parts of the unfinished code are missing. New ones appear within a few minutes: try again.')
  console.log(`\nUnfinished code of ${work.at}, ${work.patch.length} characters, from commit ${work.base}. Player: ${clean(work.nick)||'no nickname'}. Note: ${work.request||'none'}`)
  if(!file)return
  if(existsSync(file))throw Error(file+' already exists.')
  writeFileSync(file,work.patch)
  console.log('Written to '+file)
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
